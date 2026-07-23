declare namespace App {
  interface Locals {
    isAdmin: boolean;
  }

  interface SessionData {
    admin: {
      authenticatedAt: number;
      email?: string;
    };
  }
}
