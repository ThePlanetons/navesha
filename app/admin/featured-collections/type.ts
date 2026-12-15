/** Poster placement on a mockup, as fractions (0–1) of the mockup image. */
export type PosterArea = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type Mockup = {
  id: string;
  name: string;
  image_url: string;
  is_active?: boolean;
  image_exists?: boolean;
  poster_area?: PosterArea | null;
};

export type PosterState = {
  file: File | null;
  preview: string;
};

export type EditorFrame = {
  x: number;
  y: number;
  width: number;
  height: number;
};
