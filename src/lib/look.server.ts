import "server-only";
import { cookies } from "next/headers";
import { LOOK_COOKIE, parseLook, type Look } from "@/lib/look";

export async function getLook(): Promise<Look> {
  return parseLook((await cookies()).get(LOOK_COOKIE)?.value);
}
