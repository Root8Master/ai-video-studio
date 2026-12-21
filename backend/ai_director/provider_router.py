"""AI provider abstraction layer.

Supports configurable LLM and vision providers with a deterministic mock
provider for automated tests and offline development. Never logs API keys.
Gracefully fails when credentials are absent.
"""

import os
import json
import time
import hashlib
from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional
from dataclasses import dataclass, field


@dataclass
class LLMResponse:
    text: str
    provider: str
    model: str
    tokens_in: int = 0
    tokens_out: int = 0
    cost_usd: float = 0.0
    latency_ms: int = 0
    raw: Optional[Dict[str, Any]] = None


@dataclass
class VisionResponse:
    description: str
    objects: List[str] = field(default_factory=list)
    confidence: float = 0.0
    provider: str = ""
    model: str = ""
    tokens_in: int = 0
    cost_usd: float = 0.0
    latency_ms: int = 0
    raw: Optional[Dict[str, Any]] = None


class ProviderError(Exception):
    """Raised when a provider call fails."""

    def __init__(self, message: str, provider: str = "", retryable: bool = False):
        super().__init__(message)
        self.provider = provider
        self.retryable = retryable


class BaseLLMProvider(ABC):
    """Abstract base for LLM providers."""

    @abstractmethod
    def generate(self, prompt: str, system: Optional[str] = None,
                 temperature: float = 0.7, max_tokens: int = 2000) -> LLMResponse:
        ...


class BaseVisionProvider(ABC):
    """Abstract base for vision providers."""

    @abstractmethod
    def describe_frame(self, image_path: str,
                       prompt: str = "Describe what is visible in this frame.") -> VisionResponse:
        ...


# ---------------------------------------------------------------------------
# Mock provider (deterministic, for tests and offline development)
# ---------------------------------------------------------------------------

class MockLLMProvider(BaseLLMProvider):
    """Deterministic mock LLM provider.

    Generates structured, plausible responses based on prompt content
    without calling any external API. Safe for automated tests.
    """

    def __init__(self, model: str = "mock-llm"):
        self.model = model
        self.provider = "mock"
        self.call_count = 0

    def _hash_prompt(self, prompt: str) -> str:
        return hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:12]

    def generate(self, prompt: str, system: Optional[str] = None,
                 temperature: float = 0.7, max_tokens: int = 2000) -> LLMResponse:
        self.call_count += 1
        start = time.time()
        phash = self._hash_prompt(prompt)

        # Deterministic response based on prompt keywords
        lower = prompt.lower()
        if "concept" in lower and "brief" in lower:
            text = self._mock_concepts()
        elif "storyboard" in lower:
            text = self._mock_storyboard()
        elif "brief" in lower and ("analy" in lower or "extract" in lower):
            text = self._mock_brief_analysis()
        elif "validate" in lower:
            text = self._mock_validation()
        else:
            text = f"Mock response for prompt hash {phash}: received {len(prompt)} characters."

        latency = int((time.time() - start) * 1000)
        return LLMResponse(
            text=text,
            provider=self.provider,
            model=self.model,
            tokens_in=len(prompt.split()),
            tokens_out=len(text.split()),
            cost_usd=0.0,
            latency_ms=latency,
        )

    def _mock_concepts(self) -> str:
        return json.dumps({
            "concepts": [
                {
                    "title": "Cinematic Journey",
                    "premise": "A visual narrative built entirely from available footage.",
                    "narrative_approach": "linear",
                    "opening_hook": "Start with the strongest opening shot.",
                    "visual_direction": "cinematic, natural lighting",
                    "emotional_progression": "calm to inspiring",
                    "suggested_pacing": "moderate",
                    "ending": "Resolve with a lingering final image.",
                    "why_it_serves_intention": "Grounded in real footage, honors creator brief.",
                    "available_footage_supports": "All scenes use verified timestamps.",
                    "missing_footage": [],
                }
            ]
        })

    def _mock_storyboard(self) -> str:
        return json.dumps({
            "scenes": [],
            "total_duration": 0,
            "notes": "Mock storyboard - replace with real analysis.",
        })

    def _mock_brief_analysis(self) -> str:
        return json.dumps({
            "intention": "Create a video based on available media.",
            "style": "documentary",
            "duration": 30,
        })

    def _mock_validation(self) -> str:
        return json.dumps({
            "intent_alignment": "pass",
            "media_grounding": "pass",
            "findings": [],
        })


class MockVisionProvider(BaseVisionProvider):
    """Deterministic mock vision provider."""

    def __init__(self, model: str = "mock-vision"):
        self.model = model
        self.provider = "mock"

    def describe_frame(self, image_path: str,
                       prompt: str = "Describe what is visible in this frame.") -> VisionResponse:
        return VisionResponse(
            description=f"Mock vision analysis of {os.path.basename(image_path)}: "
                        "a scene with visible subjects and environment.",
            objects=["subject", "environment"],
            confidence=0.5,
            provider=self.provider,
            model=self.model,
        )


# ---------------------------------------------------------------------------
# Real LLM provider (placeholder - requires credentials)
# ---------------------------------------------------------------------------

class RealLLMProvider(BaseLLMProvider):
    """Real LLM provider via HTTP API.

    Implementation left minimal: reads provider/model from env, raises
    ProviderError if credentials missing. Integrate with a specific
    vendor's SDK as needed.
    """

    def __init__(self):
        self.provider = os.getenv("AI_PROVIDER", "unknown")
        self.model = os.getenv("AI_MODEL", "unknown")
        self.api_key = os.getenv("AI_API_KEY")

    def generate(self, prompt: str, system: Optional[str] = None,
                 temperature: float = 0.7, max_tokens: int = 2000) -> LLMResponse:
        if not self.api_key:
            raise ProviderError(
                "AI_API_KEY not configured. Set AI_PROVIDER, AI_MODEL, and AI_API_KEY "
                "to use a real LLM provider, or use the mock provider.",
                provider=self.provider,
                retryable=False,
            )
        raise ProviderError(
            f"Real LLM provider '{self.provider}' not yet implemented.",
            provider=self.provider,
            retryable=False,
        )


class RealVisionProvider(BaseVisionProvider):
    """Real vision provider via HTTP API (placeholder)."""

    def __init__(self):
        self.provider = os.getenv("VISION_PROVIDER", "unknown")
        self.model = os.getenv("VISION_MODEL", "unknown")
        self.api_key = os.getenv("AI_API_KEY")

    def describe_frame(self, image_path: str,
                       prompt: str = "Describe what is visible in this frame.") -> VisionResponse:
        if not self.api_key:
            raise ProviderError(
                "AI_API_KEY not configured for vision provider.",
                provider=self.provider,
                retryable=False,
            )
        raise ProviderError(
            f"Real vision provider '{self.provider}' not yet implemented.",
            provider=self.provider,
            retryable=False,
        )


# ---------------------------------------------------------------------------
# Provider router
# ---------------------------------------------------------------------------

class ProviderRouter:
    """Routes LLM/vision requests to configured providers.

    Falls back to the mock provider when no real credentials are configured.
    Never logs API keys.
    """

    def __init__(self, use_mock: Optional[bool] = None):
        if use_mock is None:
            use_mock = not bool(os.getenv("AI_API_KEY"))
        self.use_mock = use_mock
        self.llm: BaseLLMProvider
        self.vision: BaseVisionProvider
        if use_mock:
            self.llm = MockLLMProvider()
            self.vision = MockVisionProvider()
        else:
            self.llm = RealLLMProvider()
            self.vision = RealVisionProvider()

    def generate_text(self, prompt: str, system: Optional[str] = None,
                      temperature: float = 0.7, max_tokens: int = 2000,
                      retries: int = 2) -> LLMResponse:
        last_err: Optional[Exception] = None
        for attempt in range(retries + 1):
            try:
                return self.llm.generate(prompt, system, temperature, max_tokens)
            except ProviderError as e:
                last_err = e
                if not e.retryable or attempt >= retries:
                    raise
                time.sleep(0.5 * (attempt + 1))
        assert last_err is not None
        raise last_err

    def describe_frame(self, image_path: str,
                       prompt: str = "Describe what is visible in this frame.",
                       retries: int = 2) -> VisionResponse:
        last_err: Optional[Exception] = None
        for attempt in range(retries + 1):
            try:
                return self.vision.describe_frame(image_path, prompt)
            except ProviderError as e:
                last_err = e
                if not e.retryable or attempt >= retries:
                    raise
                time.sleep(0.5 * (attempt + 1))
        assert last_err is not None
        raise last_err

    @property
    def is_mock(self) -> bool:
        return self.use_mock
