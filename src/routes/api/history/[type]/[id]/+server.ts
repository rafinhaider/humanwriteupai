import type { RequestHandler } from './$types';
import { requireVerifiedUser } from '$lib/server/auth-guard';
import { prisma } from '$lib/db/prisma';
import { json } from '@sveltejs/kit';

export const GET: RequestHandler = async ({ params, locals }) => {
	// Require authentication
	const authError = requireVerifiedUser(locals);
	if (authError) return authError;

	const { type, id } = params;
	const userId = locals.user!.id;

	if (type === 'rewrite') {
		const item = await prisma.rewriteHistory.findFirst({
			where: { id, userId }  // Ensure user owns this record
		});
		
		if (!item) {
			return json({ error: 'Not found' }, { status: 404 });
		}
		
		return json({
			id: item.id,
			inputText: item.inputText,
			outputText: item.outputText,
			wordCount: item.wordCount,
			mode: item.mode,
			createdAt: item.createdAt.toISOString()
		});
	}

	if (type === 'detection') {
		const item = await prisma.detectionHistory.findFirst({
			where: { id, userId }
		});
		
		if (!item) {
			return json({ error: 'Not found' }, { status: 404 });
		}
		
		return json({
			id: item.id,
			inputText: item.inputText,
			percentage: item.percentage,
			createdAt: item.createdAt.toISOString()
		});
	}

	return json({ error: 'Invalid type' }, { status: 400 });
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	const authError = requireVerifiedUser(locals);
	if (authError) return authError;

	const { type, id } = params;
	const userId = locals.user!.id;

	try {
		if (type === 'rewrite') {
			await prisma.rewriteHistory.deleteMany({
				where: { id, userId }
			});
		} else if (type === 'detection') {
			await prisma.detectionHistory.deleteMany({
				where: { id, userId }
			});
		} else {
			return json({ error: 'Invalid type' }, { status: 400 });
		}
		
		return json({ success: true });
	} catch {
		return json({ error: 'Failed to delete' }, { status: 500 });
	}
};
