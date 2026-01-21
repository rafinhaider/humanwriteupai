<script lang="ts">
	// Detector gauge component - graphical percentage meter
	export let percentage: number = 0;
	export let explanation: string = '';
	export let size: 'sm' | 'md' | 'lg' = 'lg';
	export let showLabel: boolean = true;
	
	// Clamp percentage between 0-100
	$: clampedPercentage = Math.max(0, Math.min(100, percentage));
	
	// SVG arc calculations
	const radius = 80;
	const strokeWidth = 12;
	const circumference = 2 * Math.PI * radius;
	
	// Calculate stroke dash for the arc (semi-circle)
	$: arcLength = (circumference / 2) * (clampedPercentage / 100);
	$: dashArray = `${arcLength} ${circumference}`;
	
	// Color based on percentage (gradient from green to red)
	$: gaugeColor = getGaugeColor(clampedPercentage);
	
	function getGaugeColor(pct: number): string {
		// Low percentage (more human-like) = green/blue
		// High percentage (more AI-like) = orange/red
		if (pct <= 30) return '#30d158'; // Green
		if (pct <= 50) return '#34c759'; // Light green
		if (pct <= 70) return '#ff9f0a'; // Orange
		if (pct <= 85) return '#ff6b35'; // Dark orange
		return '#ff453a'; // Red
	}
	
	// Size configurations
	$: sizeConfig = {
		sm: { width: 160, fontSize: '2rem', labelSize: '0.75rem' },
		md: { width: 200, fontSize: '2.5rem', labelSize: '0.875rem' },
		lg: { width: 260, fontSize: '3.5rem', labelSize: '1rem' }
	}[size];
</script>

<div class="detector-gauge size-{size}">
	<div class="gauge-container" style="width: {sizeConfig.width}px">
		<svg 
			viewBox="0 0 200 120" 
			class="gauge-svg"
			role="img"
			aria-label="AI detection score: {clampedPercentage}%"
		>
			<!-- Background arc -->
			<path
				d="M 20 100 A 80 80 0 0 1 180 100"
				fill="none"
				stroke="rgba(0, 0, 0, 0.08)"
				stroke-width={strokeWidth}
				stroke-linecap="round"
			/>
			
			<!-- Foreground arc (animated) -->
			<path
				d="M 20 100 A 80 80 0 0 1 180 100"
				fill="none"
				stroke={gaugeColor}
				stroke-width={strokeWidth}
				stroke-linecap="round"
				stroke-dasharray={dashArray}
				class="gauge-fill"
			/>
			
			<!-- Tick marks -->
			<g class="tick-marks">
				<line x1="20" y1="100" x2="20" y2="92" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
				<line x1="60" y1="32" x2="56" y2="39" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
				<line x1="100" y1="20" x2="100" y2="28" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
				<line x1="140" y1="32" x2="144" y2="39" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
				<line x1="180" y1="100" x2="180" y2="92" stroke="rgba(0,0,0,0.2)" stroke-width="1"/>
			</g>
			
			<!-- Scale labels -->
			<text x="20" y="115" class="scale-label" text-anchor="middle">0</text>
			<text x="100" y="10" class="scale-label" text-anchor="middle">50</text>
			<text x="180" y="115" class="scale-label" text-anchor="middle">100</text>
		</svg>
		
		<!-- Percentage display -->
		<div class="percentage-display" style="font-size: {sizeConfig.fontSize}">
			<span class="percentage-value" style="color: {gaugeColor}">{clampedPercentage}</span>
			<span class="percentage-symbol">%</span>
		</div>
		
		{#if showLabel}
			<p class="gauge-label" style="font-size: {sizeConfig.labelSize}">AI Probability Score</p>
		{/if}
	</div>
	
	{#if explanation}
		<div class="explanation">
			<p class="explanation-text">{explanation}</p>
		</div>
	{/if}
</div>

<style>
	.detector-gauge {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-6);
	}
	
	.gauge-container {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	
	.gauge-svg {
		width: 100%;
		height: auto;
		overflow: visible;
	}
	
	.gauge-fill {
		transition: stroke-dasharray 1s cubic-bezier(0.34, 1.56, 0.64, 1), stroke 0.4s ease;
		filter: drop-shadow(0 2px 4px rgba(0, 0, 0, 0.1));
	}
	
	.scale-label {
		font-size: 10px;
		fill: var(--color-text-tertiary);
		font-family: var(--font-family);
	}
	
	.percentage-display {
		position: absolute;
		bottom: 20px;
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: baseline;
		gap: 2px;
	}
	
	.percentage-value {
		font-weight: var(--font-weight-bold);
		line-height: 1;
		letter-spacing: -0.02em;
		transition: color 0.4s ease;
	}
	
	.percentage-symbol {
		font-size: 0.4em;
		font-weight: var(--font-weight-medium);
		color: var(--color-text-tertiary);
	}
	
	.gauge-label {
		margin-top: var(--space-2);
		color: var(--color-text-secondary);
		text-align: center;
	}
	
	.explanation {
		max-width: 400px;
		text-align: center;
	}
	
	.explanation-text {
		font-size: var(--font-size-base);
		color: var(--color-text-secondary);
		line-height: var(--line-height-relaxed);
	}
	
	/* Size variants */
	.size-sm .gauge-container {
		width: 160px;
	}
	
	.size-sm .percentage-display {
		bottom: 15px;
	}
	
	.size-md .gauge-container {
		width: 200px;
	}
	
	.size-lg .gauge-container {
		width: 260px;
	}
</style>
