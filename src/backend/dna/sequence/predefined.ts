// Import predefined scaffold sequences as raw text.
import m13mp18 from "./predefined/M13mp18.txt?raw";
import p7308 from "./predefined/p7308.txt?raw";
import p7560 from "./predefined/p7560.txt?raw";
import p8064 from "./predefined/p8064.txt?raw";
import p8634 from "./predefined/p8634.txt?raw";

// Available predefined scaffold sequences
export const PREDEFINED_SEQUENCE: Record<string, string> = {
  m13mp18: m13mp18.trim(),
  p7308: p7308.trim(),
  p7560: p7560.trim(),
  p8064: p8064.trim(),
  p8634: p8634.trim(),
};
