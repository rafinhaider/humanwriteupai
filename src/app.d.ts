// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
import type { Role } from '@prisma/client';

declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			user: {
				id: string;
				email: string;
				role: Role;
				planId: string | null;
			} | null;
			fingerprint: string | null;
			ip: string;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
