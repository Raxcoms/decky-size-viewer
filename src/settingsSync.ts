const eventName = "size-viewer-settings-changed";

export function createSettingsSync<T>(target: EventTarget) {
  return {
    publish(value: T, source: symbol) {
      target.dispatchEvent(new CustomEvent(eventName, { detail: { value, source } }));
    },
    subscribe(listener: (value: T, source: symbol) => void) {
      const handler = (event: Event) => {
        const detail = (event as CustomEvent<{ value: T; source: symbol }>).detail;
        if (detail) listener(detail.value, detail.source);
      };
      target.addEventListener(eventName, handler);
      return () => target.removeEventListener(eventName, handler);
    },
  };
}
