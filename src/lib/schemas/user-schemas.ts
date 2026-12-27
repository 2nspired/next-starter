import { z } from "zod";

/** Empty means no name. The app then shows the email address. */
export const displayNameSchema = z.string().trim().max(100, "Name is too long.");
