
// this file is generated — do not edit it


declare module "svelte/elements" {
	export interface HTMLAttributes<T> {
		'data-sveltekit-keepfocus'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-noscroll'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-preload-code'?:
			| true
			| ''
			| 'eager'
			| 'viewport'
			| 'hover'
			| 'tap'
			| 'off'
			| undefined
			| null;
		'data-sveltekit-preload-data'?: true | '' | 'hover' | 'tap' | 'off' | undefined | null;
		'data-sveltekit-reload'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-replacestate'?: true | '' | 'off' | undefined | null;
	}
}

export {};


declare module "$app/types" {
	export interface AppTypes {
		RouteId(): "/" | "/account" | "/ai-detector" | "/ai-rewriter" | "/api" | "/api/auth" | "/api/auth/google" | "/api/detect" | "/api/rewrite" | "/api/stripe" | "/api/stripe/webhook" | "/api/usage" | "/billing" | "/blog" | "/blog/[slug]" | "/dashboard" | "/faq" | "/pricing" | "/sitemap.xml";
		RouteParams(): {
			"/blog/[slug]": { slug: string }
		};
		LayoutParams(): {
			"/": { slug?: string };
			"/account": Record<string, never>;
			"/ai-detector": Record<string, never>;
			"/ai-rewriter": Record<string, never>;
			"/api": Record<string, never>;
			"/api/auth": Record<string, never>;
			"/api/auth/google": Record<string, never>;
			"/api/detect": Record<string, never>;
			"/api/rewrite": Record<string, never>;
			"/api/stripe": Record<string, never>;
			"/api/stripe/webhook": Record<string, never>;
			"/api/usage": Record<string, never>;
			"/billing": Record<string, never>;
			"/blog": { slug?: string };
			"/blog/[slug]": { slug: string };
			"/dashboard": Record<string, never>;
			"/faq": Record<string, never>;
			"/pricing": Record<string, never>;
			"/sitemap.xml": Record<string, never>
		};
		Pathname(): "/" | "/account" | "/account/" | "/ai-detector" | "/ai-detector/" | "/ai-rewriter" | "/ai-rewriter/" | "/api" | "/api/" | "/api/auth" | "/api/auth/" | "/api/auth/google" | "/api/auth/google/" | "/api/detect" | "/api/detect/" | "/api/rewrite" | "/api/rewrite/" | "/api/stripe" | "/api/stripe/" | "/api/stripe/webhook" | "/api/stripe/webhook/" | "/api/usage" | "/api/usage/" | "/billing" | "/billing/" | "/blog" | "/blog/" | `/blog/${string}` & {} | `/blog/${string}/` & {} | "/dashboard" | "/dashboard/" | "/faq" | "/faq/" | "/pricing" | "/pricing/" | "/sitemap.xml" | "/sitemap.xml/";
		ResolvedPathname(): `${"" | `/${string}`}${ReturnType<AppTypes['Pathname']>}`;
		Asset(): "/og-images/.gitkeep" | "/robots.txt" | string & {};
	}
}