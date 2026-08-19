'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import {
    Dialog,
    DialogOverlay,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import { cn } from '@/util/utils';

/** Session-scoped key that suppresses the modal for the rest of the session. */
export const GETTING_STARTED_STORAGE_KEY = 'dotcms_getting_started_dismissed';

export const MODAL_KICKER = 'Start here';
export const MODAL_TITLE = 'Where would you like to start?';
export const MODAL_DESCRIPTION = 'Choose a resource to begin exploring dotCMS.';
export const MODAL_OPTION_DOCS_LABEL = 'Browse Documentation';
export const MODAL_OPTION_DOCS_DESCRIPTION =
    'Read guides, platform concepts, and API documentation.';
export const MODAL_OPTION_LEARNING_LABEL = 'Explore Learning Resources';
export const MODAL_OPTION_LEARNING_DESCRIPTION =
    'Browse tutorials, videos, and structured learning materials.';
export const MODAL_FOOTER_PREFIX = 'Choose a path, or press ';
export const MODAL_FOOTER_ESC = 'Esc';
export const MODAL_FOOTER_SUFFIX = ' to continue browsing.';

export const DOCS_DESTINATION = '/docs';
export const LEARNING_DESTINATION = '/learning';

type DismissReason = 'close_button' | 'escape' | 'overlay';

interface ModalEventShown {
    name: 'modal_shown';
    route: string;
}
interface ModalEventDismissed {
    name: 'modal_dismissed';
    reason: DismissReason;
}
interface ModalEventOptionSelected {
    name: 'option_selected';
    destination: string;
}
type ModalEvent = ModalEventShown | ModalEventDismissed | ModalEventOptionSelected;

function track(event: ModalEvent) {
    window.dispatchEvent(new CustomEvent('dotcms:modal', { detail: event }));
}

function readDismissedFlag(): boolean {
    try {
        return window.sessionStorage.getItem(GETTING_STARTED_STORAGE_KEY) === 'true';
    } catch {
        // sessionStorage unavailable (e.g. blocked privacy mode): show the
        // modal rather than crashing the homepage.
        return false;
    }
}

function writeDismissedFlag(): void {
    try {
        window.sessionStorage.setItem(GETTING_STARTED_STORAGE_KEY, 'true');
    } catch {
        // Storage unavailable; nothing persisted, safest to ignore.
    }
}

/**
 * "Choose where to start" modal for the dotCMS Developer Center homepage.
 *
 * Rendered only when the resolved pathname is exactly `/`, and only once per
 * browser session (see `GETTING_STARTED_STORAGE_KEY`). The dialog itself is
 * built on the repository's Radix-backed Dialog wrapper and extends it with a
 * visible close button, Escape handling, focus management, and the analytics
 * event bus without modifying the upstream wrapper.
 */
export default function GettingStartedModal() {
    const pathname = usePathname();
    const router = useRouter();
    const [open, setOpen] = React.useState(false);
    const closeButtonRef = React.useRef<HTMLButtonElement>(null);
    const closingRef = React.useRef(false);
    const didEvaluateRef = React.useRef(false);

    const isHomepage = pathname === '/';

    // Visibility guard. The server render (pathname === null) and every
    // non-homepage route return null so no dialog markup is ever emitted, and
    // the sessionStorage check runs once on the client after hydration.
    React.useEffect(() => {
        if (!isHomepage) {
            closingRef.current = false;
            didEvaluateRef.current = false;
            setOpen(false);
            return;
        }

        if (readDismissedFlag() || didEvaluateRef.current) {
            return;
        }

        didEvaluateRef.current = true;
        closingRef.current = false;
        track({ name: 'modal_shown', route: '/' });
        setOpen(true);
    }, [isHomepage]);

    if (!isHomepage) {
        return null;
    }

    function dismiss(reason: DismissReason) {
        if (closingRef.current) {
            return;
        }
        closingRef.current = true;
        track({ name: 'modal_dismissed', reason });
        writeDismissedFlag();
        setOpen(false);
    }

    function selectOption(destination: typeof DOCS_DESTINATION | typeof LEARNING_DESTINATION) {
        if (closingRef.current) {
            return;
        }
        closingRef.current = true;
        track({ name: 'option_selected', destination });
        writeDismissedFlag();
        setOpen(false);
        router.push(destination);
    }

    const optionCardClasses =
        'group flex min-h-[140px] flex-col items-start justify-between gap-4 rounded-md border border-border bg-background p-[22px] text-left text-foreground transition-[border-color,box-shadow,transform] duration-200 ease-out ' +
        'hover:-translate-y-0.5 hover:border-primary hover:shadow-[0_0_0_1px_hsl(var(--border))] ' +
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ' +
        'sm:min-h-[178px]';

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                setOpen(nextOpen);
            }}
        >
            <DialogPrimitive.Portal>
                <DialogOverlay className="bg-[rgb(24_24_27_/_0.58)]" />
                <DialogPrimitive.Content
                    onOpenAutoFocus={(event) => {
                        event.preventDefault();
                        closeButtonRef.current?.focus();
                    }}
                    onEscapeKeyDown={(event) => {
                        event.preventDefault();
                        dismiss('escape');
                    }}
                    onPointerDownOutside={() => {
                        dismiss('overlay');
                    }}
                    className={cn(
                        'fixed left-1/2 top-1/2 z-50 flex w-full max-w-[720px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-border bg-background text-foreground outline-none shadow-[0_24px_70px_rgb(24_24_27_/_0.22)]',
                        'duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]'
                    )}
                >
                    <DialogPrimitive.Close asChild>
                        <button
                            ref={closeButtonRef}
                            type="button"
                            aria-label="Close dialog"
                            onClick={() => dismiss('close_button')}
                            className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                        >
                            <X className="h-[18px] w-[18px]" aria-hidden="true" />
                        </button>
                    </DialogPrimitive.Close>

                    <div className="px-6 pb-6 pt-8 sm:px-10 sm:pt-9">
                        <p className="mb-3.5 font-mono text-xs font-bold uppercase tracking-widest text-primary">
                            {MODAL_KICKER}
                        </p>
                        <DialogTitle
                            id="getting-started-dialog-title"
                            className="text-[1.75rem] font-semibold leading-tight tracking-tight sm:text-[2.25rem]"
                        >
                            {MODAL_TITLE}
                        </DialogTitle>
                        <DialogDescription
                            id="getting-started-dialog-description"
                            className="mt-2.5 max-w-[500px] text-base text-muted-foreground"
                        >
                            {MODAL_DESCRIPTION}
                        </DialogDescription>
                    </div>

                    <div className="grid grid-cols-1 gap-3 px-6 pb-6 sm:grid-cols-2 sm:px-10 sm:pb-10">
                        <a
                            href={DOCS_DESTINATION}
                            onClick={(event) => {
                                event.preventDefault();
                                selectOption(DOCS_DESTINATION);
                            }}
                            className={optionCardClasses}
                        >
                            <span className="block">
                                <span className="block text-lg font-bold tracking-tight">
                                    {MODAL_OPTION_DOCS_LABEL}
                                </span>
                                <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                                    {MODAL_OPTION_DOCS_DESCRIPTION}
                                </span>
                            </span>
                            <span className="self-end text-[22px] leading-none text-primary" aria-hidden="true">
                                ↗
                            </span>
                        </a>

                        <a
                            href={LEARNING_DESTINATION}
                            onClick={(event) => {
                                event.preventDefault();
                                selectOption(LEARNING_DESTINATION);
                            }}
                            className={optionCardClasses}
                        >
                            <span className="block">
                                <span className="block text-lg font-bold tracking-tight">
                                    {MODAL_OPTION_LEARNING_LABEL}
                                </span>
                                <span className="mt-2 block text-sm leading-relaxed text-muted-foreground">
                                    {MODAL_OPTION_LEARNING_DESCRIPTION}
                                </span>
                            </span>
                            <span className="self-end text-[22px] leading-none text-primary" aria-hidden="true">
                                ↗
                            </span>
                        </a>
                    </div>

                    <div className="border-t border-border px-6 py-3.5 text-xs text-muted-foreground sm:px-10 sm:py-4">
                        {MODAL_FOOTER_PREFIX}
                        <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs">
                            {MODAL_FOOTER_ESC}
                        </kbd>
                        {MODAL_FOOTER_SUFFIX}
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </Dialog>
    );
}