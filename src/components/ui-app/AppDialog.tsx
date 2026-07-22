"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface AppDialogProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  /** Footer content (usually right-aligned AppButtons). */
  footer?: ReactNode;
  children: ReactNode;
  /** Extra classes for the popup (e.g. width: "max-w-xs"). */
  className?: string;
  /**
   * Extra classes for the scrollable body wrapper. Use to override the default
   * `overflow-y-auto p-4` (e.g. `flex-1 min-h-0 overflow-hidden p-0` for a
   * full-height internal layout). twMerge resolves conflicting utilities.
   */
  bodyClassName?: string;
  /**
   * When false, the Escape key does NOT close the dialog (the close X and
   * programmatic close still work). A backdrop click never closes the dialog
   * regardless of this flag — it is modal. Default true.
   */
  dismissible?: boolean;
  /** Hide the header close (X) button. Default false. */
  hideClose?: boolean;
  /**
   * When false, the dialog cannot be dragged by its header. Default true
   * (only applies when a `title` is rendered, since the header is the handle).
   */
  draggable?: boolean;
  /**
   * Keydown handler attached to the dialog root, so it fires for keys pressed
   * anywhere inside the dialog (body inputs, footer buttons) regardless of
   * which element has focus. Useful for dialog-wide shortcuts such as arrow-key
   * list navigation. Call `preventDefault()` to suppress the default action
   * (e.g. an input's caret movement).
   */
  onKeyDown?: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
}

/**
 * Modal dialog, modeled on the legacy Svelte `Dialog2` (myclinic-ts
 * `src/lib/Dialog2.svelte`): a backdrop that covers the page, a draggable
 * title bar, and a body/footer.
 *
 * Deliberately NOT built on Base UI's Dialog. Base UI's non-modal dialog
 * relied on focus management (closeOnFocusOut) and pointer-outside detection
 * to dismiss. Both misfire in this app: opening a *portalled* child control
 * (a date-picker Popover, a Select) moves focus outside the popup, and
 * clicking a control that unmounts itself (e.g. a クリア link that clears a
 * field) drops focus to <body> — either one would auto-close the dialog. A
 * plain modal has none of that machinery: it closes only on an explicit action
 * (the X button, Escape, or a programmatic `onClose`), so interacting with the
 * dialog's own contents can never dismiss it.
 *
 * Truly modal: the backdrop blocks the page underneath but a backdrop click is
 * a no-op (it never dismisses), matching the legacy `Dialog2`/`Screen` whose
 * screen click just `preventDefault`s. The dialog is dismissed only via the X
 * button, Escape (when `dismissible`), or a programmatic `onClose`.
 *
 * Stacking: the backdrop and popup both use `z-50` and are portalled to
 * <body>. Nested dialogs and portalled child popovers/selects (also `z-50`)
 * therefore stack purely by DOM/mount order — a later-mounted element paints
 * on top — which is how Base UI's portals behaved too. Escape is routed to the
 * topmost dialog via a small open-dialog stack.
 *
 * The popup is centered via Tailwind's `-translate-x-1/2 -translate-y-1/2`,
 * which in Tailwind v4 sets the CSS `translate` property. Dragging the header
 * applies the pixel offset through the *independent* CSS `transform` property,
 * which composes additively on top of the centering `translate` without
 * overriding it. This works regardless of the base translate, so callers may
 * override the centering (e.g. DrawerDialog pins itself with `top-[30px]
 * translate-y-0`) without the drag jumping at start. At offset (0,0) no
 * `transform` is set, so there is no jump and no ancestor-transform dependency.
 */

// Module-level stack of currently-open dialogs, by unique id, in open order.
// The last entry is the topmost. Used to route Escape to the topmost dialog
// only (the topmost backdrop already covers lower ones for click dismissal).
let dialogIdSeq = 0;
const openDialogStack: number[] = [];

export default function AppDialog({
  open,
  onClose,
  title,
  footer,
  children,
  className,
  bodyClassName,
  dismissible = true,
  hideClose = false,
  draggable = true,
  onKeyDown,
}: AppDialogProps) {
  const [mounted, setMounted] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const popupRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  // Stable unique id for this dialog instance (for the open-dialog stack).
  const idRef = useRef<number>(0);
  if (idRef.current === 0) idRef.current = ++dialogIdSeq;

  // In-progress drag: pointer start + offset at drag start.
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  // createPortal needs document.body; only available after mount (client).
  useEffect(() => setMounted(true), []);

  // Re-center whenever the dialog is (re)opened, and register on the open
  // stack so Escape can find the topmost dialog.
  useEffect(() => {
    if (!open) return;
    setOffset({ x: 0, y: 0 });
    const id = idRef.current;
    openDialogStack.push(id);
    return () => {
      const i = openDialogStack.lastIndexOf(id);
      if (i >= 0) openDialogStack.splice(i, 1);
    };
  }, [open]);

  // Escape closes the topmost dialog (when dismissible).
  useEffect(() => {
    if (!open || !dismissible) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      if (openDialogStack[openDialogStack.length - 1] !== idRef.current) return;
      e.stopPropagation();
      onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, dismissible, onClose]);

  // Default initial focus: focus the first focusable element in the body (so
  // the dialog is keyboard-usable on open). Deferred a frame so any child that
  // sets its own autoFocus wins; skipped entirely if focus is already inside.
  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const popup = popupRef.current;
      if (!popup) return;
      if (popup.contains(document.activeElement)) return;
      const focusable = bodyRef.current?.querySelector<HTMLElement>(
        'input:not([disabled]), textarea:not([disabled]), select:not([disabled]), button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
      );
      (focusable ?? popup).focus();
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  const dragEnabled = draggable && title != null;

  function onHeaderPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!dragEnabled) return;
    // Ignore drags that start on interactive controls (e.g. the close X).
    if ((e.target as HTMLElement).closest("button, a, input")) return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onHeaderPointerMove(e: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    setOffset({
      x: drag.originX + (e.clientX - drag.startX),
      y: drag.originY + (e.clientY - drag.startY),
    });
  }

  function onHeaderPointerUp(e: PointerEvent<HTMLDivElement>) {
    if (dragRef.current?.pointerId === e.pointerId) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragRef.current = null;
    }
  }

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50">
      {/* Backdrop: blocks the page underneath; clicking it is a no-op (modal). */}
      <div className="absolute inset-0 bg-black/10" />
      <div
        ref={popupRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        onKeyDown={onKeyDown}
        style={
          offset.x !== 0 || offset.y !== 0
            ? {
                // Tailwind v4 centers via the CSS `translate` property
                // (`translate: -50% -50%`). Apply the drag offset through the
                // *independent* `transform` property so it composes on top of
                // whatever base `translate` the className sets (centered, or a
                // caller override like `translate-y-0`). At (0,0) this style is
                // omitted entirely, so there is no jump at drag start.
                transform: `translate(${offset.x}px, ${offset.y}px)`,
              }
            : undefined
        }
        className={cn(
          "fixed left-1/2 top-1/2 flex max-h-[90vh] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 flex-col rounded-md bg-white text-black shadow-lg ring-1 ring-black/10 outline-none",
          className
        )}
      >
        {title != null && (
          <div
            onPointerDown={onHeaderPointerDown}
            onPointerMove={onHeaderPointerMove}
            onPointerUp={onHeaderPointerUp}
            className={cn(
              "flex items-center justify-between gap-2 border-b px-4 py-3",
              dragEnabled && "cursor-move touch-none select-none"
            )}
          >
            <div className="text-base font-bold">{title}</div>
            {!hideClose && (
              <button
                type="button"
                aria-label="閉じる"
                onClick={onClose}
                className="text-gray-500 hover:text-gray-800"
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}
        <div ref={bodyRef} className={cn("overflow-y-auto p-4", bodyClassName)}>
          {children}
        </div>
        {footer != null && (
          <div className="flex items-center justify-end gap-2 border-t px-4 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
