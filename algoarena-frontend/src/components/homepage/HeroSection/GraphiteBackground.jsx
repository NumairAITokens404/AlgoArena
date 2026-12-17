import { lazy, Suspense, useCallback, useState } from 'react';
import GraphiteFallback from './GraphiteFallback';
const AeroShards = lazy(() => import('../../effects/AeroShards/AeroShards'));

export default function GraphiteBackground() {
    const [failed, setFailed] = useState('');
    const handleError = useCallback(error => setFailed(error?.message || 'WebGPU renderer failed'), []);
    return <div className="graphite-background" aria-hidden="true" data-renderer={failed ? 'canvas2d' : 'webgpu'} data-render-error={failed || undefined}>
        {failed ? <GraphiteFallback dark /> : <Suspense fallback={<GraphiteFallback dark />}>
            <AeroShards
                shardColor="#a1a1aa"
                accentColor="#f4f4f5"
                placement="full"
                material="chrome"
                markers="plus"
                count={650}
                dpr={1}
                speed={0.6}
                depthOfField={0.75}
                vignette={0.3}
                mouseInteraction
                pulseOnClick
                holdToGather
                billow={0.7}
                glow={0}
                onError={handleError}
            />
        </Suspense>}
    </div>;
}
