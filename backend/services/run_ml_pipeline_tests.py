"""
EarlyCare ML Pipeline Test Runner
=================================
Runs training and self-tests for all four future-risk regression models.

Usage examples:
- python services/run_ml_pipeline_tests.py
- python services/run_ml_pipeline_tests.py --retrain --samples 1800
"""

from __future__ import annotations

import argparse
import json
from typing import Any, Dict

from services.diabetes_model import run_self_tests as diabetes_tests
from services.diabetes_model import save_model as diabetes_save
from services.diabetes_model import train_model as diabetes_train
from services.heart_disease_model import run_self_tests as heart_tests
from services.heart_disease_model import save_model as heart_save
from services.heart_disease_model import train_model as heart_train
from services.hypertension_model import run_self_tests as hyper_tests
from services.hypertension_model import save_model as hyper_save
from services.hypertension_model import train_model as hyper_train
from services.cholesterol_model import run_self_tests as chol_tests
from services.cholesterol_model import save_model as chol_save
from services.cholesterol_model import train_model as chol_train


def run_all(retrain: bool, samples: int) -> Dict[str, Any]:
    summary: Dict[str, Any] = {}

    if retrain:
        summary["diabetes_metrics"] = diabetes_train(n_samples=samples)
        diabetes_save()

        summary["hypertension_metrics"] = hyper_train(n_samples=samples)
        hyper_save()

        summary["heart_disease_metrics"] = heart_train(n_samples=max(samples, 1500))
        heart_save()

        summary["cholesterol_metrics"] = chol_train(n_samples=samples)
        chol_save()

    summary["diabetes_tests"] = diabetes_tests()
    summary["hypertension_tests"] = hyper_tests()
    summary["heart_disease_tests"] = heart_tests()
    summary["cholesterol_tests"] = chol_tests()

    summary["all_passed"] = all(
        [
            summary["diabetes_tests"]["passed"],
            summary["hypertension_tests"]["passed"],
            summary["heart_disease_tests"]["passed"],
            summary["cholesterol_tests"]["passed"],
        ]
    )

    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Run EarlyCare ML future-risk model tests")
    parser.add_argument(
        "--retrain",
        action="store_true",
        help="Retrain all models before tests and persist artifacts",
    )
    parser.add_argument(
        "--samples",
        type=int,
        default=1400,
        help="Synthetic sample size per model when retraining",
    )
    args = parser.parse_args()

    results = run_all(retrain=args.retrain, samples=args.samples)
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
