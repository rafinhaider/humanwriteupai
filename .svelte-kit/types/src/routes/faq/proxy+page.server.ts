// @ts-nocheck
import type { PageServerLoad } from './$types';

interface FAQItem {
	id: string;
	question: string;
	answer: string;
	category: string;
}

export const load = async () => {
	const seo = {
		title: 'FAQ',
		description: 'Find answers to common questions about HumanWriteup\'s AI text rewriter and content detector. Learn about usage limits, privacy, and detection accuracy.',
		canonical: 'https://humanwriteup.com/faq'
	};

	const faqs: FAQItem[] = [
		// General
		{
			id: 'what-is-humanwriteup',
			question: 'What is HumanWriteup?',
			answer: 'HumanWriteup is a suite of AI-powered writing tools that help you transform AI-generated content into more natural, human-sounding text. We also offer an AI content detector to analyze text for informational purposes.',
			category: 'General'
		},
		{
			id: 'how-does-rewriter-work',
			question: 'How does the AI text rewriter work?',
			answer: 'Our rewriter analyzes your input text and rephrases it to sound more natural and human-like while preserving the original meaning. The processing happens entirely server-side for privacy, and we don\'t store your text after processing.',
			category: 'General'
		},
		{
			id: 'is-my-data-private',
			question: 'Is my data private and secure?',
			answer: 'Yes. All processing happens server-side and your text is not stored after the rewriting or detection process completes. We don\'t share your content with third parties, and we use encrypted connections for all data transfers.',
			category: 'General'
		},
		// AI Detector
		{
			id: 'detector-accuracy',
			question: 'How accurate is the AI detector?',
			answer: 'AI detection technology is experimental and results vary significantly across different tools and text types. Our detector provides informational estimates only and should NOT be used as definitive proof of AI or human authorship. No AI detector is 100% accurate, and false positives/negatives are common.',
			category: 'AI Detector'
		},
		{
			id: 'detector-disclaimer',
			question: 'Why do you include a disclaimer about AI detection?',
			answer: 'We believe in transparency. Current AI detection technology has significant limitations and can produce inconsistent results. Academic institutions, employers, and others should not rely solely on AI detection tools to make consequential decisions. Our disclaimer helps users understand these limitations.',
			category: 'AI Detector'
		},
		{
			id: 'what-does-score-mean',
			question: 'What does the detection score mean?',
			answer: 'The score represents an estimate of how likely the text is to be AI-generated, expressed as a percentage (0-100%). A higher score suggests more AI-like patterns were detected. However, this is only an estimate and should be treated as informational, not conclusive.',
			category: 'AI Detector'
		},
		// Usage & Limits
		{
			id: 'word-limits',
			question: 'What are the word limits for each plan?',
			answer: 'Guest users (no account) get 300 words per day. Free accounts get 500 words per day. Pro subscribers get 50,000 words per month. Limits reset daily at midnight UTC for free tiers, or monthly for Pro plans.',
			category: 'Usage & Limits'
		},
		{
			id: 'what-counts-as-word',
			question: 'What counts as a word?',
			answer: 'A word is any sequence of characters separated by spaces. Contractions (like "don\'t") count as one word. Numbers and hyphenated words also count as single words.',
			category: 'Usage & Limits'
		},
		{
			id: 'unused-words-rollover',
			question: 'Do unused words roll over to the next period?',
			answer: 'No, unused words do not roll over. Daily limits reset at midnight UTC each day, and monthly limits reset at the start of each billing cycle.',
			category: 'Usage & Limits'
		},
		// Billing
		{
			id: 'payment-methods',
			question: 'What payment methods do you accept?',
			answer: 'We accept all major credit cards (Visa, MasterCard, American Express, Discover) through Stripe, our secure payment processor. We may add additional payment methods in the future.',
			category: 'Billing'
		},
		{
			id: 'cancel-anytime',
			question: 'Can I cancel my subscription anytime?',
			answer: 'Yes, you can cancel your Pro subscription at any time from your billing page. Your access will continue until the end of your current billing period, and you won\'t be charged again.',
			category: 'Billing'
		},
		{
			id: 'refund-policy',
			question: 'What is your refund policy?',
			answer: 'We offer a 7-day money-back guarantee for new Pro subscriptions. If you\'re not satisfied, contact us within 7 days of your first payment for a full refund.',
			category: 'Billing'
		}
	];

	// Group FAQs by category
	const categories = [...new Set(faqs.map(f => f.category))];

	return { seo, faqs, categories };
};
;null as any as PageServerLoad;