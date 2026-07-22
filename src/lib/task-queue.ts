export class TaskQueue {
  private queue: (() => Promise<void>)[] = [];
  private isRunning = false;

  append(task: () => Promise<void>): void {
    this.queue.push(task);
    if (!this.isRunning) {
      void this.start();
    }
  }

  private async start() {
    this.isRunning = true;
    while (true) {
      const p = this.queue.shift();
      if (p == undefined) {
        break;
      }
      try {
        await p();
      } catch (ex) {
        console.error(ex);
      }
    }
    this.isRunning = false;
  }

  clear(): void {
    this.queue = [];
  }
}
