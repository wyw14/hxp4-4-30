export const vertexShaderSource = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
varying vec2 v_texCoord;

void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
    v_texCoord = a_texCoord;
}
`;

export const fragmentShaderSource = `
precision highp float;

varying vec2 v_texCoord;

uniform float u_time;
uniform float u_signalStrength;
uniform float u_staticAmount;
uniform float u_distortionAmount;
uniform float u_vhsTint;
uniform vec3 u_signalColor;
uniform float u_rainIntensity;
uniform float u_lowFlicker;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), f.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
        f.y
    );
}

float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
        value += amplitude * noise(p);
        p *= 2.0;
        amplitude *= 0.5;
    }
    return value;
}

void main() {
    vec2 uv = v_texCoord;
    vec2 distortedUV = uv;
    
    float slowTime = u_time * mix(1.0, 0.08, u_lowFlicker);
    
    float staticNoise = hash(uv * vec2(640.0, 480.0) + vec2(slowTime * 120.0, slowTime * 87.0));
    staticNoise += hash(uv * vec2(320.0, 240.0) + vec2(slowTime * 60.0, slowTime * 43.0)) * 0.5;
    staticNoise *= mix(0.75, 0.35, u_lowFlicker);
    
    float waveOffset = sin(uv.y * 80.0 + slowTime * 3.0) * 0.003;
    waveOffset += sin(uv.y * 40.0 + slowTime * 1.7) * 0.005;
    waveOffset *= u_distortionAmount * mix(1.0, 0.2, u_lowFlicker);
    distortedUV.x += waveOffset;
    
    float glitchThreshold = u_distortionAmount * 0.3 * mix(1.0, 0.0, u_lowFlicker);
    if (hash(vec2(floor(uv.y * 480.0), slowTime * 10.0)) > (1.0 - glitchThreshold)) {
        distortedUV.x += (hash(vec2(floor(uv.y * 480.0), slowTime * 20.0)) - 0.5) * 0.08;
    }
    
    float scanline = sin(distortedUV.y * 480.0 * 3.14159) * 0.08 + 0.92;
    
    float rainEffect = 0.0;
    if (u_rainIntensity > 0.0) {
        float rainTimeScale = mix(1.0, 0.15, u_lowFlicker);
        float rainStreak = hash(vec2(floor(distortedUV.x * 80.0 + slowTime * 200.0 * rainTimeScale), floor(distortedUV.y * 600.0 - slowTime * 1500.0 * rainTimeScale)));
        rainEffect = smoothstep(0.92, 1.0, rainStreak) * u_rainIntensity * mix(0.5, 0.15, u_lowFlicker);
    }
    
    vec3 staticColor = vec3(staticNoise);
    staticColor += vec3((hash(uv + vec2(slowTime * 45.0, 0.0)) - 0.5) * 0.1 * mix(1.0, 0.15, u_lowFlicker));
    
    vec3 signalColorMix = mix(staticColor, u_signalColor, u_signalStrength * 0.85);
    
    vec3 vignetteColor = vec3(0.0);
    float dist = distance(uv, vec2(0.5, 0.5));
    float vignette = smoothstep(0.55, 0.9, dist);
    
    vec3 finalColor = mix(signalColorMix, vignetteColor, vignette * 0.85);
    finalColor *= scanline;
    finalColor += rainEffect * vec3(0.5, 0.6, 0.8);
    
    if (u_signalStrength > 0.1) {
        float barTimeScale = mix(1.0, 0.0, u_lowFlicker);
        float bars = sin(distortedUV.x * 80.0 + slowTime * 5.0 * barTimeScale) * 0.5 + 0.5;
        finalColor += u_signalColor * bars * u_signalStrength * 0.15 * mix(1.0, 0.25, u_lowFlicker);
        
        float vertBars = sin(distortedUV.y * 40.0 - slowTime * 3.0 * barTimeScale) * 0.5 + 0.5;
        finalColor += u_signalColor * vertBars * u_signalStrength * 0.1 * mix(1.0, 0.2, u_lowFlicker);
    }
    
    if (u_vhsTint > 0.0) {
        float vhsTimeScale = mix(1.0, 0.05, u_lowFlicker);
        float r = fbm(uv * vec2(30.0, 20.0) + vec2(slowTime * 0.5 * vhsTimeScale, slowTime * 0.5 * vhsTimeScale));
        float g = fbm(uv * vec2(30.0, 20.0) + vec2(slowTime * 0.5 * vhsTimeScale + 100.0, slowTime * 0.5 * vhsTimeScale + 100.0));
        float b = fbm(uv * vec2(30.0, 20.0) + vec2(slowTime * 0.5 * vhsTimeScale + 200.0, slowTime * 0.5 * vhsTimeScale + 200.0));
        vec3 vhsNoise = vec3(r, g, b) * 0.3 * mix(1.0, 0.3, u_lowFlicker);
        finalColor = mix(finalColor, finalColor + vhsNoise, u_vhsTint);
        
        vec3 tint = vec3(1.0, 0.92, 0.75);
        finalColor *= mix(vec3(1.0), tint, u_vhsTint * 0.35);
    }
    
    finalColor += vec3((hash(uv * 1000.0 + slowTime * 500.0) - 0.5) * 0.02 * u_staticAmount * mix(1.0, 0.1, u_lowFlicker));
    
    vec2 crtCurve = abs(uv - vec2(0.5));
    float curveMask = smoothstep(0.55, 0.48, max(crtCurve.x, crtCurve.y));
    finalColor *= curveMask;
    
    finalColor = pow(finalColor, vec3(0.92));
    
    gl_FragColor = vec4(finalColor, 1.0);
}
`;
