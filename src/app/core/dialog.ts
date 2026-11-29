import type { TranslationKey } from "../i18n/translationKeys";
import type { LocaleContextPayload } from "../i18n/types";

export type DialogType = "confirm" | "prompt" | "alert";

export type DialogValidationError =
  | string
  | {
      messageKey: TranslationKey;
      fallback: string;
      params?: LocaleContextPayload;
    };

export interface ConfirmDialogOptions {
  title?: string;
  titleKey?: TranslationKey;
  message: string;
  messageKey?: TranslationKey;
  titleParams?: LocaleContextPayload;
  messageParams?: LocaleContextPayload;
  confirmText?: string;
  confirmTextKey?: TranslationKey;
  cancelText?: string;
  cancelTextKey?: TranslationKey;
  danger?: boolean;
}

export interface PromptDialogOptions {
  title?: string;
  titleKey?: TranslationKey;
  message?: string;
  messageKey?: TranslationKey;
  titleParams?: LocaleContextPayload;
  messageParams?: LocaleContextPayload;
  defaultValue?: string;
  placeholder?: string;
  confirmText?: string;
  confirmTextKey?: TranslationKey;
  cancelText?: string;
  cancelTextKey?: TranslationKey;
  placeholderKey?: TranslationKey;
  placeholderParams?: LocaleContextPayload;
  validate?: (value: string) => DialogValidationError | null | undefined;
}

export interface AlertDialogOptions {
  title?: string;
  titleKey?: TranslationKey;
  message: string;
  messageKey?: TranslationKey;
  titleParams?: LocaleContextPayload;
  messageParams?: LocaleContextPayload;
  type?: "info" | "warning" | "error" | "success";
  confirmText?: string;
  confirmTextKey?: TranslationKey;
}

type DialogState =
  | {
      type: "confirm";
      options: ConfirmDialogOptions;
      resolve: (value: boolean) => void;
    }
  | {
      type: "prompt";
      options: PromptDialogOptions;
      resolve: (value: string | null) => void;
    }
  | {
      type: "alert";
      options: AlertDialogOptions;
      resolve: () => void;
    }
  | null;

let currentDialogState: DialogState = null;
const listeners = new Set<(state: DialogState) => void>();

function notify() {
  listeners.forEach((listener) => listener(currentDialogState));
}

export const dialogManager = {
  subscribe(listener: (state: DialogState) => void) {
    listeners.add(listener);
    listener(currentDialogState);
    return () => {
      listeners.delete(listener);
    };
  },

  getState() {
    return currentDialogState;
  },

  confirm(options: ConfirmDialogOptions | string): Promise<boolean> {
    const opts: ConfirmDialogOptions = typeof options === "string" ? { message: options } : options;
    return new Promise<boolean>((resolve) => {
      currentDialogState = {
        type: "confirm",
        options: opts,
        resolve: (val) => {
          currentDialogState = null;
          notify();
          resolve(val);
        },
      };
      notify();
    });
  },

  prompt(options: PromptDialogOptions | string): Promise<string | null> {
    const opts: PromptDialogOptions = typeof options === "string" ? { message: options } : options;
    return new Promise<string | null>((resolve) => {
      currentDialogState = {
        type: "prompt",
        options: opts,
        resolve: (val) => {
          currentDialogState = null;
          notify();
          resolve(val);
        },
      };
      notify();
    });
  },

  alert(options: AlertDialogOptions | string): Promise<void> {
    const opts: AlertDialogOptions = typeof options === "string" ? { message: options } : options;
    return new Promise<void>((resolve) => {
      currentDialogState = {
        type: "alert",
        options: opts,
        resolve: () => {
          currentDialogState = null;
          notify();
          resolve();
        },
      };
      notify();
    });
  },
};
