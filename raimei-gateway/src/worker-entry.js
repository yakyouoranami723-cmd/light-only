import { DurableObject } from "cloudflare:workers";
import { ChatRequestCoordinatorCore } from "./chat-request-coordinator.js";
import gatewayWorker from "./index.js";

/**
 * Cloudflare runtime adapter. The coordination logic stays in a Node-testable
 * module; only this deployment entrypoint imports the Workers runtime class.
 */
export class ChatRequestCoordinator extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.coordinator = new ChatRequestCoordinatorCore(ctx);
  }

  async fetch(request) {
    return this.coordinator.fetch(request);
  }
}

export default gatewayWorker;
