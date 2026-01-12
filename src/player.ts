export class Player {
  constructor() {
    console.info("Player created");
  }

  init() {
    console.info("Player initialized");
  }

  update() {
    console.info("Player updated");
  }

  destroy() {
    console.info("Player destroyed");
  }
}

/**
 * Static singleton wrapper for Player class that proxies method calls
 * to the underlying Player instance.
 */
export class StaticPlayer {
  private static instance: Player | null = null;
    
  /**
   * Get or create the Player instance
   */
  public static getInstance(): Player {
    if (!StaticPlayer.instance) {
      StaticPlayer.instance = new Player();
    }
    return StaticPlayer.instance;
  }
  
  /**
   * Reset the singleton instance (useful for testing or state resets)
   */
  public static reset(): void {
    if (StaticPlayer.instance) {
      StaticPlayer.instance.destroy();
      StaticPlayer.instance = null;
    }
  }
}

// Define a type that combines both static and instance methods
export type StaticPlayerType = typeof StaticPlayer & Player;

// Create a proxy to forward method calls to the Player instance
// This allows calling StaticPlayer.method() instead of StaticPlayer.getInstance().method()
const staticPlayerHandler: ProxyHandler<typeof StaticPlayer> = {
  get(target: typeof StaticPlayer, prop: string | symbol, receiver: unknown): unknown {
    const instance = StaticPlayer.getInstance();
    
    // If the property exists on StaticPlayer, return it
    if (prop in target) {
      return Reflect.get(target, prop, receiver);
    }
    
    // Otherwise, proxy to the instance method
    const instanceProp = instance[prop as keyof Player];
    if (typeof instanceProp === 'function') {
      return (...args: unknown[]) => {
        return (instanceProp as (...args: unknown[]) => unknown).apply(instance, args);
      };
    }
    
    // Return the property from the instance
    return instanceProp;
  }
};

// Apply the proxy to StaticPlayer and cast it to the combined type
// This gives TypeScript awareness of both static and instance methods
export const Player$ = new Proxy(StaticPlayer, staticPlayerHandler) as StaticPlayerType;