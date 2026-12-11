// Where files in public/ are served from. Empty on dash.taisi.ca itself; set
// NEXT_PUBLIC_ASSET_ORIGIN=https://dash.taisi.ca so pages shown on taisi.ca
// (the public curriculum, through taisi.ca's rewrite) still find them.
export const asset = (path: string) => `${process.env.NEXT_PUBLIC_ASSET_ORIGIN ?? ""}${path}`;
