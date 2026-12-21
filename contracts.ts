// Contract boundary for licensed catalogs. No commercial service is enabled.
export type Usage =
  | "play"
  | "score"
  | "lyrics"
  | "translate"
  | "key"
  | "tempo"
  | "record"
  | "edit"
  | "mix"
  | "share"
  | "coach"
  | "duet"
  | "battle"
  | "cup"
  | "offline";
type License = {
  regions: string[];
  expiresAt: string;
  permissions: Partial<Record<Usage, boolean>>;
};
export function permitted(
  l: License | undefined,
  region: string,
  use: Usage,
  now = Date.now(),
) {
  return (
    !!l &&
    l.permissions[use] === true &&
    l.regions.includes(region) &&
    Date.parse(l.expiresAt) > now
  );
}
export interface Catalog<T> {
  search(q: string): T[];
  get(id: number): T;
  allowed(id: number, use: Usage): boolean;
}
export interface LicensedCatalog<T> extends Catalog<T> {
  license(id: number, region: string): Promise<License | undefined>;
  backing(id: number): Promise<Blob>;
  lyrics(id: number): Promise<{ seconds: number; text: string }[]>;
  melody(
    id: number,
  ): Promise<{ seconds: number; duration: number; midi: number }[]>;
  logPlay(id: number, region: string, eventId: string): Promise<void>;
  statement(
    period: string,
  ): Promise<{ plays: number; currency: string; royalties: number }>;
}
