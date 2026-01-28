import type { PageServerLoad } from './$types';
import { getBillingStatus } from '$lib/server/billing';
import { prisma } from '$lib/db/prisma';

// Number of history items to show on dashboard
const HISTORY_LIMIT = 10;

// Helper to create preview text (first 100 chars)
function createPreview(text: string, maxLength = 100): string {
	if (text.length <= maxLength) return text;
	return text.slice(0, maxLength).trim() + '...';
}

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.user!.id;
	
	// Fetch all data in parallel for better performance
	const [billingStatus, rewriteHistory, detectionHistory] = await Promise.all([
		getBillingStatus(userId),
		
		// Fetch recent rewrites
		prisma.rewriteHistory.findMany({
			where: { userId },
			orderBy: { createdAt: 'desc' },
			take: HISTORY_LIMIT,
			select: {
				id: true,
				inputText: true,
				outputText: true,
				wordCount: true,
				createdAt: true
			}
		}),
		
		// Fetch recent detections
		prisma.detectionHistory.findMany({
			where: { userId },
			orderBy: { createdAt: 'desc' },
			take: HISTORY_LIMIT,
			select: {
				id: true,
				inputText: true,
				percentage: true,
				createdAt: true
			}
		})
	]);
	
	return {
		billing: billingStatus,
		rewriteHistory: rewriteHistory.map(item => ({
			id: item.id,
			preview: createPreview(item.inputText),
			wordCount: item.wordCount,
			createdAt: item.createdAt.toISOString()
		})),
		detectionHistory: detectionHistory.map(item => ({
			id: item.id,
			preview: createPreview(item.inputText),
			score: item.percentage,
			createdAt: item.createdAt.toISOString()
		}))
	};
};
