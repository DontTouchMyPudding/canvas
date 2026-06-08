export {};

declare global {
  interface WindowEventMap {
    subscribe: CustomEvent<{ msg: string }>;
  }
}
