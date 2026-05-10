from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, List, Optional, Sequence, Tuple

import numpy as np
import pandas as pd
from joblib import dump, load
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

from utils.validators import get_risk_level_from_score


ARTIFACT_VERSION = 7


@dataclass(frozen=True)
class RiskModelConfig:
    name: str
    model_path: Path
    features: Sequence[str]
    defaults: Dict[str, float]
    aliases: Dict[str, str]
    synthetic_generator: Callable[[np.random.Generator, int], pd.DataFrame]
    self_test_cases: Callable[[], Dict[str, Dict[str, Any]]]
    primary_feature_for_monotonicity: Optional[str] = None


class ProgressiveRiskModelBase:
    def __init__(self, config: RiskModelConfig, random_state: int = 42) -> None:
        self.config = config
        self.random_state = random_state
        self.best_model: Any = None
        self.scaler: Optional[StandardScaler] = None
        self.best_model_name = ""
        self.best_mae = 25.0
        self.metrics: Dict[str, Dict[str, float]] = {}
        self.feature_importance: Dict[str, float] = {}
        self.artifact_version = 0
        self.feature_columns: List[str] = self._expected_feature_columns()

    @property
    def feature_names(self) -> List[str]:
        return list(self.config.features)

    def _engineered_feature_columns(self) -> List[str]:
        if self.config.name == "diabetes":
            return ["glucose_ratio"]
        if self.config.name == "cholesterol":
            return ["ldl_ratio"]
        if self.config.name == "hypertension":
            return ["bp_ratio"]
        if self.config.name == "heart_disease":
            return ["cholesterol_ratio"]
        return []

    def _expected_feature_columns(self) -> List[str]:
        return list(self.feature_names) + self._engineered_feature_columns()

    def _normalize_key(self, key: str) -> str:
        return key.lower().strip().replace(" ", "_").replace("-", "_")

    def _coerce_value(self, value: Any) -> Optional[float]:
        if value is None or value == "":
            return None
        if isinstance(value, dict) and "value" in value:
            value = value["value"]
        if isinstance(value, (int, float, np.integer, np.floating)):
            return float(value)
        if isinstance(value, str):
            cleaned = value.strip().replace(",", "")
            try:
                return float(cleaned)
            except ValueError:
                token = ""
                for char in cleaned:
                    if char.isdigit() or char in {".", "-", "+"}:
                        token += char
                    elif token:
                        break
                if token:
                    try:
                        return float(token)
                    except ValueError:
                        return None
        return None

    def _standardize_input(self, input_dict: Dict[str, Any]) -> Dict[str, float]:
        standardized: Dict[str, float] = {}
        lowered: Dict[str, Any] = {}
        for key, value in input_dict.items():
            lowered[self._normalize_key(str(key))] = value

        for feature in self.feature_names:
            raw_value = None
            canonical = self._normalize_key(feature)
            if canonical in lowered:
                raw_value = lowered[canonical]
            else:
                for alias, target in self.config.aliases.items():
                    if target == feature and alias in lowered:
                        raw_value = lowered[alias]
                        break

            value = self._coerce_value(raw_value)
            if value is None:
                value = float(self.config.defaults.get(feature, 0.0))
            standardized[feature] = float(value)
        return standardized

    def _build_dataframe(self, input_dict: Dict[str, Any]) -> pd.DataFrame:
        standardized = self._standardize_input(input_dict)
        df = pd.DataFrame([standardized])
        df = self._feature_engineering(df)
        feature_columns = self.feature_columns or self._expected_feature_columns()
        if self.best_model is not None and hasattr(self.best_model, "feature_names_in_"):
            feature_columns = list(self.best_model.feature_names_in_)
        df = df.reindex(columns=feature_columns, fill_value=0.0)
        if self.scaler is not None:
            scaled = self.scaler.transform(df)
            df = pd.DataFrame(scaled, columns=feature_columns, index=df.index)
        return df

    def _feature_engineering(self, frame: pd.DataFrame) -> pd.DataFrame:
        engineered = frame.copy()
        if self.config.name == "diabetes" and "fasting_glucose" in engineered:
            engineered["glucose_ratio"] = engineered["fasting_glucose"] / 140.0
        elif self.config.name == "cholesterol" and "ldl" in engineered:
            engineered["ldl_ratio"] = engineered["ldl"] / 240.0
        elif self.config.name == "hypertension" and "systolic_bp" in engineered:
            engineered["bp_ratio"] = engineered["systolic_bp"] / 140.0
        elif self.config.name == "heart_disease":
            if "total_cholesterol" in engineered:
                engineered["cholesterol_ratio"] = engineered["total_cholesterol"] / 240.0
            elif "cholesterol" in engineered:
                engineered["cholesterol_ratio"] = engineered["cholesterol"] / 240.0
        return engineered

    def _make_models(self) -> List[Tuple[str, Any]]:
        return [
            (
                "random_forest",
                RandomForestRegressor(
                    n_estimators=400,
                    max_depth=None,
                    min_samples_split=2,
                    min_samples_leaf=1,
                    random_state=self.random_state,
                    n_jobs=-1,
                ),
            ),
            (
                "gradient_boosting",
                GradientBoostingRegressor(random_state=self.random_state),
            ),
        ]

    def _calculate_feature_importance(self) -> Dict[str, float]:
        if self.best_model is None:
            return {}

        model = self.best_model
        model_features = self.feature_columns or self._expected_feature_columns()
        importance = np.zeros(len(model_features), dtype=float)
        if hasattr(model, "feature_importances_"):
            importance = np.asarray(model.feature_importances_, dtype=float)
        total = float(importance.sum())
        if total > 0:
            importance = importance / total
        return {feature: float(value) for feature, value in zip(model_features, importance)}

    def _primary_feature_floor(self, standardized_row: Dict[str, float]) -> Optional[float]:
        feature = self.config.primary_feature_for_monotonicity
        if not feature:
            return None

        value = standardized_row.get(feature)
        if value is None:
            return None

        if self.config.name == "diabetes" and feature == "hba1c":
               anchors = [(5.7, 10), (6.0, 30), (6.4, 45), (6.5, 55), (7.5, 65), (8.5, 80), (9.5, 95)]
        elif self.config.name == "cholesterol" and feature == "ldl":
               anchors = [(100, 10), (130, 25), (160, 45), (200, 70), (240, 85), (280, 95)]
        elif self.config.name == "hypertension" and feature == "systolic_bp":
               anchors = [(120, 10), (129, 25), (139, 45), (160, 70), (180, 85), (200, 95)]
        elif self.config.name == "heart_disease" and feature == "total_cholesterol":
               anchors = [(160, 10), (190, 25), (220, 45), (250, 60), (300, 75), (340, 90)]
        else:
            return None

        xs = np.array([point[0] for point in anchors], dtype=float)
        ys = np.array([point[1] for point in anchors], dtype=float)
        return float(np.interp(float(value), xs, ys, left=ys[0], right=ys[-1]))

    def _predict_from_row(self, row: Dict[str, float]) -> float:
        if self.best_model is None:
            raise RuntimeError("Model is not ready")
        standardized_row = self._standardize_input(row)
        df = self._build_dataframe(standardized_row)
        prediction = float(self.best_model.predict(df)[0])
        floor = self._primary_feature_floor(standardized_row)
        if floor is not None:
            prediction = max(prediction, floor)
        return float(max(0.0, min(100.0, prediction)))

    def _contributing_factors(self, input_dict: Dict[str, Any], score: float) -> List[Dict[str, Any]]:
        baseline_row = {feature: float(self.config.defaults.get(feature, 0.0)) for feature in self.feature_names}
        baseline_score = self._predict_from_row(baseline_row)
        standardized = self._standardize_input(input_dict)

        deltas: List[Tuple[str, float, str]] = []
        for feature in self.feature_names:
            scenario = dict(baseline_row)
            scenario[feature] = standardized[feature]
            scenario_score = self._predict_from_row(scenario)
            delta = abs(scenario_score - baseline_score)
            direction = "higher" if scenario_score >= baseline_score else "lower"
            deltas.append((feature, delta, direction))

        deltas.sort(key=lambda item: item[1], reverse=True)
        if not deltas:
            return []

        max_delta = max(delta for _, delta, _ in deltas) or 1.0
        factors: List[Dict[str, Any]] = []
        for feature, delta, direction in deltas[:5]:
            ratio = delta / max_delta
            impact = "high" if ratio >= 0.66 else "moderate" if ratio >= 0.33 else "low"
            factors.append(
                {
                    "feature": feature,
                    "impact": impact,
                    "direction": direction,
                    "delta": round(float(delta), 3),
                }
            )

        if score >= 75 and factors and all(item["impact"] != "high" for item in factors):
            factors[0]["impact"] = "high"
        return factors

    def train_model(self, n_samples: int) -> Dict[str, Dict[str, float]]:
        data = self.config.synthetic_generator(np.random.default_rng(self.random_state), n_samples)
        X = self._feature_engineering(data[list(self.feature_names)].copy())
        y = data["risk_score"]

        X_train, X_test, y_train, y_test = train_test_split(
            X,
            y,
            test_size=0.22,
            random_state=self.random_state,
        )

        scaler = StandardScaler()
        X_train_scaled = pd.DataFrame(
            scaler.fit_transform(X_train),
            columns=X_train.columns,
            index=X_train.index,
        )
        X_test_scaled = pd.DataFrame(
            scaler.transform(X_test),
            columns=X_test.columns,
            index=X_test.index,
        )

        best_mae = float("inf")
        best_name = ""
        best_model = None
        metrics: Dict[str, Dict[str, float]] = {}

        for name, model in self._make_models():
            model.fit(X_train_scaled, y_train)
            pred = np.clip(model.predict(X_test_scaled), 0, 100)
            mae = float(mean_absolute_error(y_test, pred))
            rmse = float(np.sqrt(mean_squared_error(y_test, pred)))
            metrics[name] = {"mae": mae, "rmse": rmse}
            if mae < best_mae:
                best_mae = mae
                best_name = name
                best_model = model

        self.scaler = scaler
        self.best_model = best_model
        self.best_model_name = best_name
        self.best_mae = best_mae
        self.metrics = metrics
        self.feature_importance = self._calculate_feature_importance()
        return metrics

    def save_model(self, model_path: Optional[Path] = None) -> Path:
        if self.best_model is None:
            raise RuntimeError("Model must be trained before saving")

        target_path = Path(model_path or self.config.model_path)
        target_path.parent.mkdir(parents=True, exist_ok=True)
        dump(
            {
                "best_model": self.best_model,
                "best_model_name": self.best_model_name,
                "best_mae": self.best_mae,
                "metrics": self.metrics,
                "feature_names": self.feature_names,
                "feature_columns": self.feature_columns or self._expected_feature_columns(),
                "defaults": self.config.defaults,
                "aliases": self.config.aliases,
                "feature_importance": self.feature_importance,
                "random_state": self.random_state,
                "scaler": self.scaler,
                "artifact_version": ARTIFACT_VERSION,
            },
            target_path,
        )
        return target_path

    def load_model(self, model_path: Optional[Path] = None) -> None:
        artifact = load(Path(model_path or self.config.model_path))
        self.best_model = artifact["best_model"]
        self.best_model_name = artifact["best_model_name"]
        self.best_mae = float(artifact.get("best_mae", artifact.get("best_rmse", 25.0)))
        self.metrics = artifact["metrics"]
        self.feature_importance = artifact.get("feature_importance", {})
        self.random_state = artifact.get("random_state", self.random_state)
        self.artifact_version = int(artifact.get("artifact_version", 0))
        self.scaler = artifact.get("scaler")
        self.feature_columns = list(artifact.get("feature_columns", self._expected_feature_columns()))

    def _artifact_is_compatible(self) -> bool:
        if self.best_model is None:
            return False
        if self.scaler is None:
            return False
        if self.artifact_version != ARTIFACT_VERSION:
            return False
        if not hasattr(self.best_model, "feature_names_in_"):
            return False
        loaded_features = list(self.best_model.feature_names_in_)
        return loaded_features == (self.feature_columns or self._expected_feature_columns())

    def _ensure_ready(self) -> None:
        if self.best_model is not None:
            return
        if self.config.model_path.exists():
            self.load_model(self.config.model_path)
            if self._artifact_is_compatible():
                return
        self.train_model(n_samples=6500)
        self.save_model(self.config.model_path)

    def get_risk_level(self, score: float) -> str:
        return get_risk_level_from_score(score)

    def predict_risk(self, input_dict: Dict[str, Any]) -> Dict[str, Any]:
        self._ensure_ready()
        standardized_input = self._standardize_input(input_dict)
        df = self._build_dataframe(standardized_input)
        score = float(self.best_model.predict(df)[0])
        floor = self._primary_feature_floor(standardized_input)
        if floor is not None:
            score = max(score, floor)
        score = float(max(0.0, min(100.0, score)))
        # NON-LINEAR BOOSTING: Increase sensitivity for high-risk values
        if score > 70:
            score = score * 1.1
        if score > 85:
            score = min(100.0, score * 1.15)
        score = float(max(0.0, min(100.0, score)))
        factors = self._contributing_factors(input_dict, score)
        return {
            "score": round(score, 2),
            "level": self.get_risk_level(score),
            "factors": standardized_input,
            "risk_score": round(score, 2),
            "risk_level": self.get_risk_level(score),
            "risk_factors": factors,
            "contributing_factors": factors,
            "confidence": round(score / 100.0, 3),
        }

    def run_self_tests(self) -> Dict[str, Any]:
        self._ensure_ready()
        results: Dict[str, Any] = {"passed": True, "checks": {}}
        test_cases = self.config.self_test_cases()

        for name, payload in test_cases.items():
            prediction = self.predict_risk(payload)
            results["checks"][name] = prediction
            expected = payload.get("expected_level")
            if expected and prediction["risk_level"] != expected:
                results["passed"] = False
                results["checks"][f"{name}_failure"] = f"Expected {expected}, got {prediction['risk_level']}"

        return results
