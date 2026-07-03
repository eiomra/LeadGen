declare module "mailparser" {
  export function simpleParser(source: unknown): Promise<{
    messageId?: string;
    subject?: string;
    text?: string;
    html?: string | false;
    from?: {
      value?: Array<{ address?: string }>;
    };
  }>;
}
