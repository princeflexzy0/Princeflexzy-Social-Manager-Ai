/**
 * Generation guard for async dashboard loads.
 *
 * A slow earlier response must never overwrite a newer one: capture a
 * token when a request starts, and only apply the result if the token
 * is still current when it resolves. Call `invalidate()` on logout,
 * workspace/platform switch, or a 401/403 so in-flight results are
 * dropped instead of repopulating cleared views. AbortController is
 * an optimization; this guard is the correctness mechanism, because
 * abort can arrive after the response has already been parsed.
 */
export class GenerationGuard {
  private generation = 0;

  begin(): number {
    this.generation += 1;
    return this.generation;
  }

  isCurrent(token: number): boolean {
    return token === this.generation;
  }

  invalidate(): void {
    this.generation += 1;
  }
}
