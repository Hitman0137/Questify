import json
import math
from pathlib import Path
import random
import sys

AI_SERVICE_ROOT = Path(__file__).resolve().parent.parent
if str(AI_SERVICE_ROOT) not in sys.path:
    sys.path.insert(0, str(AI_SERVICE_ROOT))

from app.services.ml.adaptive import (  # noqa: E402
    ACTION_CLASSES,
    DEFAULT_MODEL_PATH,
    DIFFICULTIES,
    AttemptFeatureInput,
    extract_features,
)

DEFAULT_SEED = 42
NUM_FEATURES = 6


def _label_rule(attempts: list[AttemptFeatureInput]) -> int:
    """Baseline teacher label matching docs/AI_FEATURES.md sliding-window rules."""
    window = attempts[-5:]
    accuracy = sum(1 for a in window if a.is_correct) / len(window)
    last_two = attempts[-2:] if len(attempts) >= 2 else []
    two_correct = len(last_two) == 2 and all(a.is_correct for a in last_two)
    two_wrong = len(last_two) == 2 and all(not a.is_correct for a in last_two)

    if accuracy >= 0.8 or two_correct:
        return 2  # step_up
    if accuracy <= 0.4 or two_wrong:
        return 0  # step_down
    return 1  # maintain


def generate_synthetic_dataset(
    *,
    num_samples: int = 600,
    seed: int = DEFAULT_SEED,
) -> list[tuple[list[float], int]]:
    rng = random.Random(seed)
    dataset: list[tuple[list[float], int]] = []
    topics = ("variables", "loops", "functions", "arrays", "closures")

    for _ in range(num_samples):
        n_attempts = rng.randint(2, 8)
        skill_prob = rng.choice([0.2, 0.35, 0.55, 0.7, 0.85, 0.95])
        current_diff = rng.choice(DIFFICULTIES)
        attempts: list[AttemptFeatureInput] = []
        for _ in range(n_attempts):
            is_correct = rng.random() < skill_prob
            time_sec = rng.uniform(8.0, 95.0)
            attempts.append(
                AttemptFeatureInput(
                    topic_tag=rng.choice(topics),
                    difficulty=current_diff,
                    is_correct=is_correct,
                    time_taken_sec=time_sec,
                )
            )
        features = extract_features(attempts, current_diff)
        label = _label_rule(attempts)
        dataset.append((features, label))

    return dataset


def _softmax(logits: list[float]) -> list[float]:
    m = max(logits)
    exps = [math.exp(v - m) for v in logits]
    s = sum(exps)
    return [e / s for e in exps]


def train_adaptive_model(
    *,
    num_samples: int = 600,
    seed: int = DEFAULT_SEED,
    epochs: int = 250,
    learning_rate: float = 0.25,
) -> dict[str, object]:
    dataset = generate_synthetic_dataset(num_samples=num_samples, seed=seed)
    split_idx = int(len(dataset) * 0.8)
    train_data = dataset[:split_idx]
    eval_data = dataset[split_idx:]

    num_classes = len(ACTION_CLASSES)
    weights = [[0.0] * NUM_FEATURES for _ in range(num_classes)]
    bias = [0.0] * num_classes

    for _ in range(epochs):
        grad_w = [[0.0] * NUM_FEATURES for _ in range(num_classes)]
        grad_b = [0.0] * num_classes
        n = len(train_data)
        for features, target in train_data:
            logits = [
                sum(w * x for w, x in zip(weights[c], features)) + bias[c]
                for c in range(num_classes)
            ]
            probs = _softmax(logits)
            for c in range(num_classes):
                err = probs[c] - (1.0 if c == target else 0.0)
                grad_b[c] += err / n
                for j in range(NUM_FEATURES):
                    grad_w[c][j] += (err * features[j]) / n
        for c in range(num_classes):
            bias[c] -= learning_rate * grad_b[c]
            for j in range(NUM_FEATURES):
                weights[c][j] -= learning_rate * grad_w[c][j]

    correct = 0
    for features, target in eval_data:
        logits = [
            sum(w * x for w, x in zip(weights[c], features)) + bias[c]
            for c in range(num_classes)
        ]
        probs = _softmax(logits)
        pred = max(range(num_classes), key=lambda c: probs[c])
        if pred == target:
            correct += 1

    eval_accuracy = round(correct / len(eval_data), 4)
    return {
        "version": "1.0.0",
        "seed": seed,
        "classes": list(ACTION_CLASSES),
        "weights": [[round(v, 6) for v in row] for row in weights],
        "bias": [round(v, 6) for v in bias],
        "metrics": {
            "train_samples": len(train_data),
            "eval_samples": len(eval_data),
            "eval_accuracy": eval_accuracy,
        },
    }


def main() -> None:
    artifact = train_adaptive_model()
    DEFAULT_MODEL_PATH.write_text(json.dumps(artifact, indent=2) + "\n", encoding="utf-8")
    metrics = artifact["metrics"]
    print(
        f"trained=adaptive_model seed={artifact['seed']} "
        f"train={metrics['train_samples']} eval={metrics['eval_samples']} "
        f"eval_accuracy={metrics['eval_accuracy']}"
    )


if __name__ == "__main__":
    main()