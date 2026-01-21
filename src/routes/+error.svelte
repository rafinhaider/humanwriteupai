<script lang="ts">
	import { page } from '$app/stores';
	// Error page component
</script>

<h1>{$page.status}</h1>
<p>{$page.error?.message}</p>
