export type WheelSlice = {
  id: string;
  /** Text on the petal, e.g. "JPG". */
  label: string;
  /** Target extension, lowercase, no dot. */
  target: string;
};

export type FileCategory = "image" | "pdf" | "text";
