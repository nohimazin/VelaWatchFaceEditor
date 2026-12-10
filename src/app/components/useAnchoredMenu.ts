import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";

interface MenuPosition {
  top: number;
  right: number;
}

export interface AnchoredMenu {
  isOpen: boolean;
  menuPos: MenuPosition | null;
  menuId: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  menuRef: RefObject<HTMLDivElement | null>;
  itemRefs: RefObject<Array<HTMLButtonElement | null>>;
  openMenu: () => void;
  closeMenu: (restoreFocus?: boolean) => void;
  toggleMenu: () => void;
  handleTriggerKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
  handleMenuKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => void;
}

/**
 * トップバーのドロップダウンメニュー共通ロジック。
 * 位置計算、外側クリック、Escape、スクロール追従、項目のフォーカス移動を扱う。
 */
export function useAnchoredMenu(itemCount: number, selectedIndex: number): AnchoredMenu {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setMenuPos({
      top: Math.round(rect.bottom + 6),
      right: Math.max(8, Math.round(window.innerWidth - rect.right)),
    });
  }, []);

  const openMenu = useCallback(() => {
    updatePosition();
    setIsOpen(true);
  }, [updatePosition]);

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const toggleMenu = useCallback(() => {
    if (isOpen) {
      closeMenu();
      return;
    }
    openMenu();
  }, [isOpen, closeMenu, openMenu]);

  // 開いた直後は現在選択中の項目へフォーカスを移す。
  useEffect(() => {
    if (!isOpen || itemCount === 0) return;
    const index = Math.min(Math.max(selectedIndex, 0), itemCount - 1);
    itemRefs.current[index]?.focus();
  }, [isOpen, itemCount, selectedIndex]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    const handleWindowBlur = () => {
      setIsOpen(false);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) setIsOpen(false);
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isOpen, updatePosition]);

  const focusOption = (index: number) => {
    if (itemCount === 0) return;
    const nextIndex = ((index % itemCount) + itemCount) % itemCount;
    itemRefs.current[nextIndex]?.focus();
  };

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const currentIndex = itemRefs.current.indexOf(
      document.activeElement as HTMLButtonElement,
    );

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        focusOption(currentIndex + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        focusOption(currentIndex <= 0 ? itemCount - 1 : currentIndex - 1);
        break;
      case "Home":
        event.preventDefault();
        focusOption(0);
        break;
      case "End":
        event.preventDefault();
        focusOption(itemCount - 1);
        break;
      case "Tab":
        // ポータルは body 末尾にあるため、Tab はメニューを閉じてトリガーへ戻す。
        event.preventDefault();
        closeMenu(true);
        break;
      default:
        break;
    }
  };

  const handleTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    openMenu();
  };

  return {
    isOpen,
    menuPos,
    menuId,
    triggerRef,
    menuRef,
    itemRefs,
    openMenu,
    closeMenu,
    toggleMenu,
    handleTriggerKeyDown,
    handleMenuKeyDown,
  };
}
