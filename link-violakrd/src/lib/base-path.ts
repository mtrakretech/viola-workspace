export const bioBasePath = process.env.NEXT_PUBLIC_BIO_BASE_PATH || "";
export const bioPath = (value: string) => bioBasePath + value;
export const bioMedia = (value: string) => value.startsWith("/uploads/") ? bioPath(value) : value;
