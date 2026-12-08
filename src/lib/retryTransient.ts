// Shared hosting occasionally answers 500-504 for a moment; one calm retry saves the user a failed upload.
export async function retryTransient<T>(run: () => Promise<T>, attempts = 3, includeNetworkErrors = false): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try { return await run(); }
    catch (error) {
      const status = (error as { status?: number }).status;
      const transient = status === undefined
        ? includeNetworkErrors && (error instanceof TypeError || (error as Error)?.name === 'TimeoutError')
        : (status >= 500 && status <= 504) || status === 429;
      if (!transient || attempt >= attempts) throw error;
      await new Promise(resolve => setTimeout(resolve, 700 * attempt));
    }
  }
}
