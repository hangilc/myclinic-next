import { toast } from "sonner";

type ToastType = "success" | "error" | "info" | "warning" | "loading";

interface ToastOptions {
  title: string;
  type?: ToastType;
  duration?: number;
  description?: string;
}

/**
 * Sonner-backed replacement for the old Chakra `createToaster`. Keeps the
 * `toaster.create({ title, type, duration })` call shape used across the app.
 * Render the matching `<Toaster />` (from sonner) once at the app root.
 */
export const toaster = {
  create(opts: ToastOptions) {
    const { title, type, duration, description } = opts;
    const o = { duration, description };
    switch (type) {
      case "success":
        return toast.success(title, o);
      case "error":
        return toast.error(title, o);
      case "info":
        return toast.info(title, o);
      case "warning":
        return toast.warning(title, o);
      case "loading":
        return toast.loading(title, o);
      default:
        return toast(title, o);
    }
  },
};
