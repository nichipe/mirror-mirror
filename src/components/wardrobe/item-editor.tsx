"use client";

import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { Camera, ImagePlus, Loader2, Plus, RotateCcw, Sparkles, X } from "lucide-react";
import { saveItem, type ItemFormState } from "@/app/(app)/armadio/actions";
import { Chip, FieldGroup, Select, Textarea, Toggle } from "@/components/form-controls";
import { Alert, Button, Field, Input } from "@/components/ui";
import { makeThumb, preparePhoto, removePhotoBackground, uploadItemImages, type RemovalProgress } from "@/lib/photo";
import {
  CATEGORIES,
  COLORS,
  FORMALITY_LABELS,
  PATTERNS,
  SEASONS,
  SUBCATEGORIES,
  WARMTH_LABELS,
  type Category,
  type Item,
  type ItemSuggestions,
} from "@/lib/wardrobe";

type PhotoState =
  | { status: "empty" }
  | { status: "existing"; url: string }
  | { status: "preparing" }
  | {
      status: "ready";
      photo: Blob;
      photoUrl: string;
      cutout: Blob | null;
      cutoutUrl: string | null;
      removing: RemovalProgress | null;
      removalError: string | null;
      useCutout: boolean;
    };

export function ItemEditor({
  userId,
  item,
  imageUrl,
  suggestions: known = { brands: [], materials: [] },
}: {
  userId: string;
  item?: Item;
  imageUrl?: string | null;
  /** Marche e materiali già usati nei capi dell'utente, da proporre. */
  suggestions?: ItemSuggestions;
}) {
  const mode = item ? "edit" : "create";
  const idRef = useRef<string | null>(item?.id ?? null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<PhotoState>(
    imageUrl ? { status: "existing", url: imageUrl } : { status: "empty" },
  );
  const [category, setCategory] = useState<Category | "">(item?.category ?? "");
  const [subcategory, setSubcategory] = useState(item?.subcategory ?? "");
  const [warmth, setWarmth] = useState(item?.warmth ?? 3);
  const [formality, setFormality] = useState(item?.formality ?? 2);
  const [uploading, setUploading] = useState(false);
  const [, startTransition] = useTransition();

  // Rilascia gli URL locali delle anteprime quando vengono sostituiti o all'uscita
  const localPhotoUrl = photo.status === "ready" ? photo.photoUrl : null;
  const localCutoutUrl = photo.status === "ready" ? photo.cutoutUrl : null;
  useEffect(() => () => void (localPhotoUrl && URL.revokeObjectURL(localPhotoUrl)), [localPhotoUrl]);
  useEffect(() => () => void (localCutoutUrl && URL.revokeObjectURL(localCutoutUrl)), [localCutoutUrl]);

  const [state, dispatch, pending] = useActionState<ItemFormState, FormData>(async (prev, formData) => {
    if (photo.status === "preparing" || (photo.status === "ready" && photo.removing)) {
      return { error: "Attendi la fine dell'elaborazione della foto." };
    }
    // Controllo rapido prima di caricare la foto (la validazione completa è sul server)
    const fieldErrors: Record<string, string> = {};
    if (!String(formData.get("name") ?? "").trim()) fieldErrors.name = "Dai un nome al capo.";
    if (!formData.get("category")) fieldErrors.category = "Scegli una categoria.";
    if (Object.keys(fieldErrors).length > 0) return { error: "Controlla i campi evidenziati.", fieldErrors };

    idRef.current ??= crypto.randomUUID();
    formData.set("id", idRef.current);
    formData.set("mode", mode);

    if (photo.status === "ready") {
      try {
        setUploading(true);
        const cutout = photo.useCutout ? photo.cutout : null;
        const thumb = await makeThumb(cutout ?? photo.photo, Boolean(cutout));
        const paths = await uploadItemImages(userId, idRef.current, {
          photo: photo.photo,
          cutout,
          thumb,
        });
        formData.set("images", JSON.stringify(paths));
      } catch (e) {
        return {
          error: e instanceof Error ? e.message : "Caricamento della foto non riuscito.",
        };
      } finally {
        setUploading(false);
      }
    } else if (mode === "create") {
      return { error: "Aggiungi una foto del capo." };
    }
    return saveItem(prev, formData);
  }, {});

  const fe = state.fieldErrors ?? {};

  async function onPhotoPicked(file: File | undefined) {
    if (!file) return;
    setPhoto({ status: "preparing" });
    let prepared: { photo: Blob; photoUrl: string };
    try {
      prepared = await preparePhoto(file);
    } catch {
      setPhoto(imageUrl ? { status: "existing", url: imageUrl } : { status: "empty" });
      alert("Impossibile leggere questa immagine. Prova con un'altra foto.");
      return;
    }
    const base = {
      status: "ready" as const,
      ...prepared,
      cutout: null,
      cutoutUrl: null,
      removalError: null,
      useCutout: false,
    };
    setPhoto({ ...base, removing: { phase: "processing", ratio: 0 } });
    try {
      const { cutout, cutoutUrl } = await removePhotoBackground(prepared.photo, (p) =>
        setPhoto((s) => (s.status === "ready" && s.photo === prepared.photo ? { ...s, removing: p } : s)),
      );
      setPhoto((s) =>
        s.status === "ready" && s.photo === prepared.photo
          ? { ...s, cutout, cutoutUrl, useCutout: true, removing: null }
          : s,
      );
    } catch (e) {
      console.error(e);
      setPhoto((s) =>
        s.status === "ready" && s.photo === prepared.photo
          ? {
              ...s,
              removing: null,
              removalError: "Non è stato possibile rimuovere lo sfondo: verrà usata la foto originale.",
            }
          : s,
      );
    }
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    // Invio manuale: evita il reset automatico del modulo dopo l'azione (si perderebbero i dati in caso di errore)
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => dispatch(formData));
  }

  const busy = pending || uploading;
  const suggestions = category ? SUBCATEGORIES[category] : [];

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start lg:gap-10"
      noValidate
    >
      {/* ── Foto (su desktop resta ferma a sinistra) ─────────── */}
      <div className="flex flex-col gap-6 lg:sticky lg:top-24">
        <section className="glass overflow-hidden rounded-3xl shadow-lg shadow-black/5">
          <PhotoArea photo={photo} />
          <div className="flex flex-wrap items-center gap-2 border-t border-line/60 p-3">
            <input
              ref={cameraRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                void onPhotoPicked(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void onPhotoPicked(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <SmallButton onClick={() => cameraRef.current?.click()} disabled={busy}>
              <Camera className="size-4" /> Scatta
            </SmallButton>
            <SmallButton onClick={() => fileRef.current?.click()} disabled={busy}>
              <ImagePlus className="size-4" /> Galleria
            </SmallButton>
            {photo.status === "ready" && photo.cutout && (
              <SmallButton
                onClick={() => setPhoto({ ...photo, useCutout: !photo.useCutout })}
                disabled={busy}
                className="ml-auto"
              >
                {photo.useCutout ? (
                  <>
                    <RotateCcw className="size-4" /> Usa originale
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" /> Senza sfondo
                  </>
                )}
              </SmallButton>
            )}
          </div>
        </section>
        {photo.status === "ready" && photo.removalError && <Alert tone="error">{photo.removalError}</Alert>}
      </div>

      <div className="flex flex-col gap-6">
        {/* ── Dati principali ──────────────────────────────────── */}
        <Field label="Nome" error={fe.name}>
          <Input
            name="name"
            defaultValue={item?.name}
            placeholder="Es. Camicia di lino bianca"
            maxLength={80}
            required
          />
        </Field>

        <FieldGroup label="Categoria" error={fe.category}>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <Chip
                key={c.id}
                type="radio"
                name="category"
                value={c.id}
                checked={category === c.id}
                onChange={() => setCategory(c.id)}
              >
                {c.label}
              </Chip>
            ))}
          </div>
        </FieldGroup>

        <Field label="Tipo" error={fe.subcategory}>
          <Input
            name="subcategory"
            value={subcategory}
            onChange={(e) => setSubcategory(e.target.value)}
            placeholder={suggestions[0] ? `Es. ${suggestions[0]}` : "Scegli prima una categoria"}
            maxLength={40}
          />
        </Field>
        {suggestions.length > 0 && (
          <div className="-mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSubcategory(s)}
                className={`h-8 shrink-0 rounded-full border px-3 text-xs transition ${
                  subcategory === s ? "border-ink bg-ink text-background" : "border-line bg-surface/70 text-muted"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}

        <FieldGroup label="Colori" hint="fino a 5" error={fe.colors}>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <label
                key={c.id}
                title={c.label}
                className="group relative flex cursor-pointer flex-col items-center gap-1"
              >
                <input
                  type="checkbox"
                  name="colors"
                  value={c.id}
                  defaultChecked={item?.colors.includes(c.id)}
                  className="peer sr-only"
                />
                <span
                  className="size-9 rounded-full border border-black/10 shadow-inner ring-offset-2 ring-offset-background transition peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:ring-2 peer-focus-visible:ring-accent dark:border-white/15"
                  style={{ background: c.hex }}
                />
                <span className="w-12 truncate text-center text-[10px] text-muted">{c.label}</span>
              </label>
            ))}
          </div>
        </FieldGroup>

        <FieldGroup label="Stagioni" error={fe.seasons}>
          <div className="flex flex-wrap gap-2">
            {SEASONS.map((s) => (
              <Chip key={s.id} name="seasons" value={s.id} defaultChecked={item?.seasons.includes(s.id)}>
                {s.label}
              </Chip>
            ))}
          </div>
        </FieldGroup>

        <FieldGroup label="Calore" hint={WARMTH_LABELS[warmth - 1]}>
          <Scale name="warmth" value={warmth} onChange={setWarmth} labels={WARMTH_LABELS} />
        </FieldGroup>

        <FieldGroup label="Stile" hint={FORMALITY_LABELS[formality - 1]}>
          <Scale name="formality" value={formality} onChange={setFormality} labels={FORMALITY_LABELS} />
        </FieldGroup>

        <div className="grid gap-3">
          <Toggle label="Impermeabile" name="waterproof" defaultChecked={item?.waterproof} />
          <Toggle label="Preferito" name="favorite" defaultChecked={item?.favorite} />
        </div>

        {/* ── Dettagli ─────────────────────────────────────────── */}
        <MultiSuggestField
          label="Materiali"
          name="materials"
          error={fe.materials}
          defaultValues={item?.materials ?? []}
          placeholder="Es. Cotone"
          maxLength={60}
          max={5}
          options={known.materials}
        />
        <SuggestField
          label="Marca"
          name="brand"
          error={fe.brand}
          defaultValue={item?.brand ?? ""}
          maxLength={60}
          options={known.brands}
        />

        <div className="grid grid-cols-2 gap-4">
          <Field label="Fantasia" error={fe.pattern}>
            <Select name="pattern" defaultValue={item?.pattern ?? ""}>
              <option value="">—</option>
              {PATTERNS.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </Select>
          </Field>
          <Field label="Taglia" error={fe.size}>
            <Input name="size" defaultValue={item?.size ?? ""} maxLength={20} />
          </Field>
        </div>
        <Field label="Acquistato il" error={fe.purchased_on}>
          <Input
            name="purchased_on"
            type="date"
            defaultValue={item?.purchased_on ?? ""}
            className="appearance-none text-left"
          />
        </Field>

        <Field label="Note" error={fe.notes}>
          <Textarea
            name="notes"
            defaultValue={item?.notes ?? ""}
            maxLength={1000}
            placeholder="Lavaggio, abbinamenti preferiti…"
          />
        </Field>

        {state.error && <Alert tone="error">{state.error}</Alert>}

        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="size-5 animate-spin" />}
          {uploading
            ? "Carico la foto…"
            : pending
              ? "Salvataggio…"
              : mode === "create"
                ? "Aggiungi all'armadio"
                : "Salva modifiche"}
        </Button>
      </div>
    </form>
  );
}

/** Campo di testo libero con i valori già usati proposti come chip (filtrati da ciò che si scrive). */
function SuggestField({
  label,
  name,
  error,
  defaultValue,
  placeholder,
  maxLength,
  options,
}: {
  label: string;
  name: string;
  error?: string;
  defaultValue: string;
  placeholder?: string;
  maxLength: number;
  options: string[];
}) {
  const [value, setValue] = useState(defaultValue);
  const term = value.trim().toLowerCase();
  const exact = options.some((o) => o.toLowerCase() === term);
  const shown = (term && !exact ? options.filter((o) => o.toLowerCase().includes(term)) : options).slice(0, 12);

  return (
    <div className="flex flex-col gap-2">
      <Field label={label} error={error}>
        <Input
          name={name}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          autoComplete="off"
          autoCapitalize="words"
        />
      </Field>
      {shown.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
          {shown.map((o) => {
            const active = o.toLowerCase() === term;
            return (
              <button
                key={o}
                type="button"
                onClick={() => setValue(active ? "" : o)}
                className={`h-8 shrink-0 rounded-full border px-3 text-xs transition ${
                  active ? "border-ink bg-ink text-background" : "border-line bg-surface/70 text-muted"
                }`}
              >
                {o}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * Elenco di valori liberi (es. materiali): i valori già usati sono proposti come chip da
 * attivare/disattivare; se ne possono aggiungere di nuovi scrivendo e premendo Invio o "+".
 */
function MultiSuggestField({
  label,
  name,
  error,
  defaultValues,
  placeholder,
  maxLength,
  max,
  options,
}: {
  label: string;
  name: string;
  error?: string;
  defaultValues: string[];
  placeholder?: string;
  maxLength: number;
  max: number;
  options: string[];
}) {
  const [values, setValues] = useState(defaultValues);
  const [draft, setDraft] = useState("");
  const has = (v: string) => values.some((x) => x.toLowerCase() === v.toLowerCase());
  const full = values.length >= max;
  const term = draft.trim().toLowerCase();
  const shown = options
    .filter((o) => !has(o) && (!term || o.toLowerCase().includes(term)))
    .slice(0, 12);

  function add(raw: string) {
    const v = raw.trim().slice(0, maxLength);
    if (!v || full || has(v)) return;
    setValues((prev) => [...prev, v]);
    setDraft("");
  }
  const remove = (v: string) => setValues((prev) => prev.filter((x) => x !== v));

  return (
    <FieldGroup label={label} hint={`fino a ${max}`} error={error}>
      <div className="flex flex-col gap-2">
        {values.map((v) => (
          <input key={v} type="hidden" name={name} value={v} />
        ))}
        {values.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {values.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => remove(v)}
                aria-label={`Rimuovi ${v}`}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-ink bg-ink pl-3 pr-2 text-xs text-background transition active:scale-[0.97]"
              >
                {v}
                <X className="size-3.5" />
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                add(draft);
              } else if (e.key === "Backspace" && draft === "" && values.length > 0) {
                remove(values[values.length - 1]);
              }
            }}
            placeholder={full ? `Massimo ${max}` : placeholder}
            maxLength={maxLength}
            disabled={full}
            autoComplete="off"
            autoCapitalize="words"
            aria-label={`Aggiungi ${label.toLowerCase()}`}
          />
          <button
            type="button"
            onClick={() => add(draft)}
            disabled={full || !draft.trim()}
            aria-label="Aggiungi"
            className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-line bg-surface transition active:scale-[0.97] disabled:opacity-40"
          >
            <Plus className="size-5" />
          </button>
        </div>
        {!full && shown.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {shown.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => add(o)}
                className="h-8 shrink-0 rounded-full border border-line bg-surface/70 px-3 text-xs text-muted transition"
              >
                {o}
              </button>
            ))}
          </div>
        )}
      </div>
    </FieldGroup>
  );
}

function PhotoArea({ photo }: { photo: PhotoState }) {
  const frame = "relative flex aspect-square w-full items-center justify-center bg-ink/[0.03] dark:bg-white/[0.03]";

  if (photo.status === "empty") {
    return (
      <div className={`${frame} flex-col gap-2 text-muted`}>
        <ImagePlus className="size-10" strokeWidth={1.25} />
        <p className="text-sm">Scatta o scegli una foto del capo</p>
        <p className="max-w-60 text-center text-xs">Lo sfondo verrà rimosso automaticamente</p>
      </div>
    );
  }
  if (photo.status === "preparing") {
    return (
      <div className={`${frame} text-muted`}>
        <Loader2 className="size-8 animate-spin" />
      </div>
    );
  }
  const src =
    photo.status === "existing" ? photo.url : photo.useCutout && photo.cutoutUrl ? photo.cutoutUrl : photo.photoUrl;
  const removing = photo.status === "ready" ? photo.removing : null;

  return (
    <div className={frame}>
      {/* eslint-disable-next-line @next/next/no-img-element -- anteprima locale (blob:) */}
      <img
        src={src}
        alt="Anteprima del capo"
        className={`size-full object-contain p-4 transition ${removing ? "opacity-60 blur-[1px]" : ""}`}
      />
      {removing && (
        <div className="glass absolute inset-x-4 bottom-4 rounded-2xl p-3 text-xs">
          <div className="mb-2 flex items-center gap-2 font-medium">
            <Loader2 className="size-4 animate-spin" />
            {removing.phase === "download"
              ? "Preparo la rimozione dello sfondo (solo la prima volta)…"
              : "Rimuovo lo sfondo…"}
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-ink transition-[width]"
              style={{
                width: `${Math.max(5, Math.round(removing.ratio * 100))}%`,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function Scale({
  name,
  value,
  onChange,
  labels,
}: {
  name: string;
  value: number;
  onChange: (v: number) => void;
  labels: string[];
}) {
  return (
    <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-line bg-surface p-1.5">
      {labels.map((label, i) => {
        const v = i + 1;
        return (
          <label
            key={v}
            title={label}
            className="flex h-10 cursor-pointer items-center justify-center rounded-xl text-sm font-medium text-muted transition has-[:checked]:bg-ink has-[:checked]:text-background"
          >
            <input
              type="radio"
              name={name}
              value={v}
              checked={value === v}
              onChange={() => onChange(v)}
              className="sr-only"
            />
            {v}
          </label>
        );
      })}
    </div>
  );
}

function SmallButton({ className = "", ...props }: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-medium transition active:scale-[0.97] disabled:opacity-50 ${className}`}
    />
  );
}
