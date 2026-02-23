"""
=============================================================================
EarlyCare - Comprehensive Model Trainer
=============================================================================
This module provides a complete ML training pipeline for healthcare risk
prediction, including:
- Multiple model comparison (Logistic Regression, Random Forest, XGBoost, SVM)
- Hyperparameter tuning with GridSearchCV/RandomizedSearchCV
- Cross-validation with stratified k-fold
- Comprehensive model evaluation (Accuracy, Precision, Recall, F1, ROC-AUC)
- Class imbalance handling
- Model persistence and versioning

Author: EarlyCare ML Team
Version: 1.0.0
=============================================================================
"""

import numpy as np
import pandas as pd
import pickle
import os
import json
from datetime import datetime
from typing import Dict, List, Tuple, Optional, Any, Union
from dataclasses import dataclass, field
from collections import defaultdict

# Core sklearn imports
from sklearn.model_selection import (
    train_test_split, cross_val_score, StratifiedKFold,
    GridSearchCV, RandomizedSearchCV
)
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    roc_auc_score, roc_curve, precision_recall_curve,
    confusion_matrix, classification_report,
    average_precision_score
)

# Model imports
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.svm import SVC

# Optional imports
try:
    from xgboost import XGBClassifier
    XGBOOST_AVAILABLE = True
except ImportError:
    XGBOOST_AVAILABLE = False
    print("Warning: XGBoost not available.")

try:
    from imblearn.over_sampling import SMOTE
    from imblearn.pipeline import Pipeline as ImbPipeline
    IMBLEARN_AVAILABLE = True
except ImportError:
    IMBLEARN_AVAILABLE = False
    print("Warning: imbalanced-learn not available.")

try:
    import matplotlib.pyplot as plt
    import seaborn as sns
    PLOTTING_AVAILABLE = True
except ImportError:
    PLOTTING_AVAILABLE = False


@dataclass
class TrainingConfig:
    """
    Configuration for model training.
    
    Attributes:
        test_size: Proportion of data for testing
        cv_folds: Number of cross-validation folds
        random_state: Random seed for reproducibility
        handle_imbalance: Whether to apply SMOTE
        tune_hyperparameters: Whether to perform hyperparameter tuning
        tuning_method: 'grid' or 'random' search
        n_iter: Number of iterations for random search
        scoring: Primary metric for optimization
    """
    test_size: float = 0.2
    cv_folds: int = 5
    random_state: int = 42
    handle_imbalance: bool = True
    tune_hyperparameters: bool = True
    tuning_method: str = 'random'  # 'grid' or 'random'
    n_iter: int = 50  # For random search
    scoring: str = 'roc_auc'
    n_jobs: int = -1


@dataclass
class ModelResult:
    """
    Container for model training results.
    
    Attributes:
        model_name: Name of the model
        model: Trained model object
        scaler: Fitted scaler (if used)
        metrics: Dictionary of evaluation metrics
        cv_scores: Cross-validation scores
        feature_importance: Feature importance scores
        training_time: Time taken to train
        best_params: Best hyperparameters (if tuning was done)
    """
    model_name: str
    model: Any
    scaler: Any = None
    metrics: Dict[str, float] = field(default_factory=dict)
    cv_scores: Dict[str, List[float]] = field(default_factory=dict)
    feature_importance: Dict[str, float] = field(default_factory=dict)
    training_time: float = 0.0
    best_params: Dict[str, Any] = field(default_factory=dict)
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert result to dictionary for serialization."""
        return {
            'model_name': self.model_name,
            'metrics': self.metrics,
            'cv_scores': {k: list(v) for k, v in self.cv_scores.items()},
            'feature_importance': self.feature_importance,
            'training_time': self.training_time,
            'best_params': self.best_params
        }


class HealthcareModelTrainer:
    """
    Comprehensive model trainer for healthcare risk prediction.
    
    This class provides end-to-end ML training capabilities including:
    - Multiple model training and comparison
    - Hyperparameter optimization
    - Cross-validation
    - Class imbalance handling
    - Comprehensive evaluation
    
    Example Usage:
        >>> trainer = HealthcareModelTrainer()
        >>> results = trainer.train_all_models(X, y, feature_names)
        >>> best_model = trainer.get_best_model()
        >>> trainer.save_model(best_model, 'models/best_model.pkl')
    """
    
    # Default hyperparameter grids for each model
    PARAM_GRIDS = {
        'logistic_regression': {
            'C': [0.001, 0.01, 0.1, 1, 10, 100],
            'penalty': ['l2'],
            'solver': ['lbfgs', 'liblinear'],
            'max_iter': [1000],
            'class_weight': ['balanced', None]
        },
        'random_forest': {
            'n_estimators': [50, 100, 200, 300],
            'max_depth': [5, 10, 15, 20, None],
            'min_samples_split': [2, 5, 10],
            'min_samples_leaf': [1, 2, 4],
            'class_weight': ['balanced', 'balanced_subsample', None]
        },
        'gradient_boosting': {
            'n_estimators': [50, 100, 200],
            'learning_rate': [0.01, 0.05, 0.1, 0.2],
            'max_depth': [3, 5, 7, 10],
            'min_samples_split': [2, 5, 10],
            'subsample': [0.8, 0.9, 1.0]
        },
        'xgboost': {
            'n_estimators': [50, 100, 200],
            'learning_rate': [0.01, 0.05, 0.1, 0.2],
            'max_depth': [3, 5, 7, 10],
            'min_child_weight': [1, 3, 5],
            'subsample': [0.8, 0.9, 1.0],
            'colsample_bytree': [0.8, 0.9, 1.0],
            'scale_pos_weight': [1, 2, 5]  # For imbalanced classes
        },
        'svm': {
            'C': [0.1, 1, 10, 100],
            'kernel': ['rbf', 'linear'],
            'gamma': ['scale', 'auto', 0.001, 0.01, 0.1],
            'class_weight': ['balanced', None]
        }
    }
    
    def __init__(self, config: TrainingConfig = None):
        """
        Initialize the model trainer.
        
        Args:
            config: Training configuration
        """
        self.config = config or TrainingConfig()
        self.results = {}
        self.best_model_name = None
        self.feature_names = None
        self.scaler = StandardScaler()
        
        # Initialize models
        self._init_models()
    
    def _init_models(self):
        """Initialize model instances."""
        self.models = {
            'logistic_regression': LogisticRegression(
                random_state=self.config.random_state,
                max_iter=1000
            ),
            'random_forest': RandomForestClassifier(
                random_state=self.config.random_state,
                n_jobs=self.config.n_jobs
            ),
            'gradient_boosting': GradientBoostingClassifier(
                random_state=self.config.random_state
            ),
            'svm': SVC(
                random_state=self.config.random_state,
                probability=True
            )
        }
        
        # Add XGBoost if available
        if XGBOOST_AVAILABLE:
            self.models['xgboost'] = XGBClassifier(
                random_state=self.config.random_state,
                use_label_encoder=False,
                eval_metric='logloss',
                n_jobs=self.config.n_jobs
            )
    
    def train_all_models(self, X: np.ndarray, y: np.ndarray,
                        feature_names: List[str] = None,
                        model_names: List[str] = None) -> Dict[str, ModelResult]:
        """
        Train and evaluate all models.
        
        Args:
            X: Feature matrix (n_samples, n_features)
            y: Target labels
            feature_names: Names of features
            model_names: List of model names to train (None = all)
            
        Returns:
            Dictionary mapping model names to ModelResult objects
        """
        self.feature_names = feature_names or [f'feature_{i}' for i in range(X.shape[1])]
        
        if model_names is None:
            model_names = list(self.models.keys())
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            X, y,
            test_size=self.config.test_size,
            random_state=self.config.random_state,
            stratify=y
        )
        
        # Scale features
        X_train_scaled = self.scaler.fit_transform(X_train)
        X_test_scaled = self.scaler.transform(X_test)
        
        # Handle class imbalance if configured
        if self.config.handle_imbalance and IMBLEARN_AVAILABLE:
            smote = SMOTE(random_state=self.config.random_state)
            X_train_scaled, y_train = smote.fit_resample(X_train_scaled, y_train)
            print(f"Applied SMOTE: {len(y_train)} samples after resampling")
        
        # Train each model
        for model_name in model_names:
            if model_name not in self.models:
                print(f"Warning: Unknown model '{model_name}'. Skipping.")
                continue
            
            print(f"\n{'='*60}")
            print(f"Training {model_name.upper()}")
            print('='*60)
            
            result = self._train_single_model(
                model_name,
                X_train_scaled, X_test_scaled,
                y_train, y_test
            )
            
            self.results[model_name] = result
            
            # Print summary
            print(f"\nResults for {model_name}:")
            print(f"  Accuracy: {result.metrics['accuracy']:.4f}")
            print(f"  Precision: {result.metrics['precision']:.4f}")
            print(f"  Recall: {result.metrics['recall']:.4f}")
            print(f"  F1-Score: {result.metrics['f1']:.4f}")
            print(f"  ROC-AUC: {result.metrics['roc_auc']:.4f}")
        
        # Determine best model
        self._determine_best_model()
        
        return self.results
    
    def _train_single_model(self, model_name: str,
                           X_train: np.ndarray, X_test: np.ndarray,
                           y_train: np.ndarray, y_test: np.ndarray) -> ModelResult:
        """
        Train a single model with optional hyperparameter tuning.
        
        Args:
            model_name: Name of the model
            X_train, X_test: Scaled feature matrices
            y_train, y_test: Labels
            
        Returns:
            ModelResult with trained model and metrics
        """
        import time
        start_time = time.time()
        
        model = self.models[model_name]
        best_params = {}
        
        # Hyperparameter tuning
        if self.config.tune_hyperparameters:
            print(f"  Performing hyperparameter tuning...")
            model, best_params = self._tune_hyperparameters(
                model_name, model, X_train, y_train
            )
            print(f"  Best parameters: {best_params}")
        else:
            # Fit with default parameters
            model.fit(X_train, y_train)
        
        training_time = time.time() - start_time
        
        # Predictions
        y_pred = model.predict(X_test)
        y_pred_proba = model.predict_proba(X_test)[:, 1] if hasattr(model, 'predict_proba') else y_pred
        
        # Calculate metrics
        metrics = self._calculate_metrics(y_test, y_pred, y_pred_proba)
        
        # Cross-validation scores
        cv_scores = self._cross_validate(model, X_train, y_train)
        
        # Feature importance
        feature_importance = self._get_feature_importance(model, model_name)
        
        return ModelResult(
            model_name=model_name,
            model=model,
            scaler=self.scaler,
            metrics=metrics,
            cv_scores=cv_scores,
            feature_importance=feature_importance,
            training_time=training_time,
            best_params=best_params
        )
    
    def _tune_hyperparameters(self, model_name: str, model,
                             X_train: np.ndarray, y_train: np.ndarray) -> Tuple[Any, Dict]:
        """
        Perform hyperparameter tuning.
        
        Args:
            model_name: Name of the model
            model: Model instance
            X_train, y_train: Training data
            
        Returns:
            Tuple of (best_model, best_params)
        """
        param_grid = self.PARAM_GRIDS.get(model_name, {})
        
        if not param_grid:
            model.fit(X_train, y_train)
            return model, {}
        
        cv = StratifiedKFold(n_splits=self.config.cv_folds, shuffle=True, 
                            random_state=self.config.random_state)
        
        if self.config.tuning_method == 'grid':
            search = GridSearchCV(
                model, param_grid,
                cv=cv,
                scoring=self.config.scoring,
                n_jobs=self.config.n_jobs,
                verbose=0
            )
        else:
            search = RandomizedSearchCV(
                model, param_grid,
                n_iter=self.config.n_iter,
                cv=cv,
                scoring=self.config.scoring,
                n_jobs=self.config.n_jobs,
                random_state=self.config.random_state,
                verbose=0
            )
        
        search.fit(X_train, y_train)
        
        return search.best_estimator_, search.best_params_
    
    def _calculate_metrics(self, y_true: np.ndarray, y_pred: np.ndarray,
                          y_pred_proba: np.ndarray) -> Dict[str, float]:
        """
        Calculate comprehensive evaluation metrics.
        
        Args:
            y_true: True labels
            y_pred: Predicted labels
            y_pred_proba: Predicted probabilities
            
        Returns:
            Dictionary of metrics
        """
        metrics = {
            'accuracy': accuracy_score(y_true, y_pred),
            'precision': precision_score(y_true, y_pred, zero_division=0),
            'recall': recall_score(y_true, y_pred, zero_division=0),
            'f1': f1_score(y_true, y_pred, zero_division=0),
            'roc_auc': roc_auc_score(y_true, y_pred_proba),
            'average_precision': average_precision_score(y_true, y_pred_proba)
        }
        
        # Confusion matrix values
        tn, fp, fn, tp = confusion_matrix(y_true, y_pred).ravel()
        metrics['true_negatives'] = int(tn)
        metrics['false_positives'] = int(fp)
        metrics['false_negatives'] = int(fn)
        metrics['true_positives'] = int(tp)
        metrics['specificity'] = tn / (tn + fp) if (tn + fp) > 0 else 0
        
        return metrics
    
    def _cross_validate(self, model, X: np.ndarray, y: np.ndarray) -> Dict[str, List[float]]:
        """
        Perform cross-validation.
        
        Args:
            model: Trained model
            X, y: Data
            
        Returns:
            Dictionary of CV scores for each metric
        """
        cv = StratifiedKFold(n_splits=self.config.cv_folds, shuffle=True,
                            random_state=self.config.random_state)
        
        scoring_metrics = ['accuracy', 'precision', 'recall', 'f1', 'roc_auc']
        cv_scores = {}
        
        for metric in scoring_metrics:
            scores = cross_val_score(model, X, y, cv=cv, scoring=metric, n_jobs=self.config.n_jobs)
            cv_scores[metric] = scores.tolist()
            cv_scores[f'{metric}_mean'] = float(np.mean(scores))
            cv_scores[f'{metric}_std'] = float(np.std(scores))
        
        return cv_scores
    
    def _get_feature_importance(self, model, model_name: str) -> Dict[str, float]:
        """
        Extract feature importance from model.
        
        Args:
            model: Trained model
            model_name: Name of the model
            
        Returns:
            Dictionary mapping feature names to importance scores
        """
        importance = {}
        
        # Tree-based models
        if hasattr(model, 'feature_importances_'):
            importances = model.feature_importances_
            for i, name in enumerate(self.feature_names):
                if i < len(importances):
                    importance[name] = float(importances[i])
        
        # Linear models (coefficients)
        elif hasattr(model, 'coef_'):
            coefs = np.abs(model.coef_).flatten()
            for i, name in enumerate(self.feature_names):
                if i < len(coefs):
                    importance[name] = float(coefs[i])
        
        # Sort by importance
        importance = dict(sorted(importance.items(), key=lambda x: x[1], reverse=True))
        
        return importance
    
    def _determine_best_model(self):
        """Determine the best model based on primary metric."""
        if not self.results:
            return
        
        best_score = -1
        best_name = None
        
        metric_key = self.config.scoring.replace('_', '')
        if metric_key == 'rocauc':
            metric_key = 'roc_auc'
        
        for name, result in self.results.items():
            score = result.metrics.get(metric_key, result.metrics.get('roc_auc', 0))
            if score > best_score:
                best_score = score
                best_name = name
        
        self.best_model_name = best_name
        print(f"\n{'='*60}")
        print(f"BEST MODEL: {best_name} (ROC-AUC: {best_score:.4f})")
        print('='*60)
    
    def get_best_model(self) -> Optional[ModelResult]:
        """
        Get the best performing model.
        
        Returns:
            ModelResult for the best model, or None
        """
        if self.best_model_name and self.best_model_name in self.results:
            return self.results[self.best_model_name]
        return None
    
    def save_model(self, result: ModelResult, filepath: str,
                  include_scaler: bool = True):
        """
        Save a trained model to disk.
        
        Args:
            result: ModelResult to save
            filepath: Path to save the model
            include_scaler: Whether to include the scaler
        """
        os.makedirs(os.path.dirname(filepath) or '.', exist_ok=True)
        
        save_data = {
            'model': result.model,
            'model_name': result.model_name,
            'feature_names': self.feature_names,
            'metrics': result.metrics,
            'best_params': result.best_params,
            'training_config': {
                'test_size': self.config.test_size,
                'cv_folds': self.config.cv_folds,
                'handle_imbalance': self.config.handle_imbalance
            },
            'timestamp': datetime.now().isoformat()
        }
        
        if include_scaler:
            save_data['scaler'] = self.scaler
        
        with open(filepath, 'wb') as f:
            pickle.dump(save_data, f)
        
        print(f"Model saved to {filepath}")
        
        # Also save metadata as JSON
        metadata_path = filepath.replace('.pkl', '_metadata.json')
        metadata = {
            'model_name': result.model_name,
            'metrics': result.metrics,
            'feature_names': self.feature_names,
            'best_params': {k: str(v) for k, v in result.best_params.items()},
            'feature_importance': result.feature_importance,
            'timestamp': datetime.now().isoformat()
        }
        
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=2)
    
    def load_model(self, filepath: str) -> Tuple[Any, Dict]:
        """
        Load a trained model from disk.
        
        Args:
            filepath: Path to the saved model
            
        Returns:
            Tuple of (model, metadata)
        """
        with open(filepath, 'rb') as f:
            data = pickle.load(f)
        
        return data['model'], data
    
    def get_comparison_report(self) -> pd.DataFrame:
        """
        Generate a comparison report of all trained models.
        
        Returns:
            DataFrame with model comparison
        """
        if not self.results:
            return pd.DataFrame()
        
        rows = []
        for name, result in self.results.items():
            row = {
                'Model': name,
                'Accuracy': result.metrics['accuracy'],
                'Precision': result.metrics['precision'],
                'Recall': result.metrics['recall'],
                'F1-Score': result.metrics['f1'],
                'ROC-AUC': result.metrics['roc_auc'],
                'Avg Precision': result.metrics['average_precision'],
                'Specificity': result.metrics['specificity'],
                'Training Time (s)': result.training_time,
                'CV ROC-AUC Mean': result.cv_scores.get('roc_auc_mean', 0),
                'CV ROC-AUC Std': result.cv_scores.get('roc_auc_std', 0)
            }
            rows.append(row)
        
        df = pd.DataFrame(rows)
        df = df.sort_values('ROC-AUC', ascending=False)
        
        return df
    
    def plot_model_comparison(self, save_path: str = None):
        """
        Plot comparison of model performances.
        
        Args:
            save_path: Path to save the plot (optional)
        """
        if not PLOTTING_AVAILABLE:
            print("Warning: Plotting libraries not available.")
            return
        
        df = self.get_comparison_report()
        
        if df.empty:
            return
        
        fig, axes = plt.subplots(1, 3, figsize=(15, 5))
        
        # Metric comparison bar chart
        metrics = ['Accuracy', 'Precision', 'Recall', 'F1-Score', 'ROC-AUC']
        x = np.arange(len(df))
        width = 0.15
        
        ax = axes[0]
        for i, metric in enumerate(metrics):
            ax.bar(x + i*width, df[metric], width, label=metric)
        ax.set_xlabel('Model')
        ax.set_ylabel('Score')
        ax.set_title('Model Performance Comparison')
        ax.set_xticks(x + width*2)
        ax.set_xticklabels(df['Model'], rotation=45, ha='right')
        ax.legend(loc='lower right')
        ax.set_ylim(0, 1.1)
        
        # ROC-AUC with error bars
        ax = axes[1]
        ax.bar(df['Model'], df['ROC-AUC'], yerr=df['CV ROC-AUC Std'], capsize=5)
        ax.set_xlabel('Model')
        ax.set_ylabel('ROC-AUC Score')
        ax.set_title('ROC-AUC with Cross-Validation Std')
        plt.setp(ax.xaxis.get_majorticklabels(), rotation=45, ha='right')
        ax.set_ylim(0, 1.1)
        
        # Training time
        ax = axes[2]
        ax.bar(df['Model'], df['Training Time (s)'])
        ax.set_xlabel('Model')
        ax.set_ylabel('Time (seconds)')
        ax.set_title('Training Time')
        plt.setp(ax.xaxis.get_majorticklabels(), rotation=45, ha='right')
        
        plt.tight_layout()
        
        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches='tight')
            print(f"Plot saved to {save_path}")
        
        plt.show()
    
    def plot_roc_curves(self, X_test: np.ndarray, y_test: np.ndarray,
                       save_path: str = None):
        """
        Plot ROC curves for all models.
        
        Args:
            X_test: Test features (scaled)
            y_test: Test labels
            save_path: Path to save the plot
        """
        if not PLOTTING_AVAILABLE:
            return
        
        plt.figure(figsize=(10, 8))
        
        for name, result in self.results.items():
            model = result.model
            if hasattr(model, 'predict_proba'):
                y_proba = model.predict_proba(X_test)[:, 1]
                fpr, tpr, _ = roc_curve(y_test, y_proba)
                auc = roc_auc_score(y_test, y_proba)
                plt.plot(fpr, tpr, label=f'{name} (AUC = {auc:.3f})')
        
        plt.plot([0, 1], [0, 1], 'k--', label='Random Classifier')
        plt.xlabel('False Positive Rate')
        plt.ylabel('True Positive Rate')
        plt.title('ROC Curves Comparison')
        plt.legend(loc='lower right')
        plt.grid(alpha=0.3)
        
        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches='tight')
        
        plt.show()
    
    def plot_feature_importance(self, model_name: str = None, top_n: int = 10,
                               save_path: str = None):
        """
        Plot feature importance for a model.
        
        Args:
            model_name: Model to plot (default: best model)
            top_n: Number of top features to show
            save_path: Path to save the plot
        """
        if not PLOTTING_AVAILABLE:
            return
        
        if model_name is None:
            model_name = self.best_model_name
        
        if model_name not in self.results:
            print(f"Model '{model_name}' not found.")
            return
        
        importance = self.results[model_name].feature_importance
        
        if not importance:
            print(f"No feature importance available for {model_name}")
            return
        
        # Sort and get top N
        sorted_items = sorted(importance.items(), key=lambda x: x[1], reverse=True)[:top_n]
        features = [item[0] for item in sorted_items]
        scores = [item[1] for item in sorted_items]
        
        plt.figure(figsize=(10, 6))
        plt.barh(range(len(features)), scores)
        plt.yticks(range(len(features)), features)
        plt.xlabel('Importance Score')
        plt.title(f'Top {top_n} Feature Importance - {model_name}')
        plt.gca().invert_yaxis()
        
        if save_path:
            plt.savefig(save_path, dpi=300, bbox_inches='tight')
        
        plt.show()


def train_disease_model(X: np.ndarray, y: np.ndarray,
                       disease_name: str,
                       feature_names: List[str] = None,
                       save_dir: str = 'models') -> ModelResult:
    """
    Convenience function to train a model for a specific disease.
    
    Args:
        X: Feature matrix
        y: Labels
        disease_name: Name of the disease (for file naming)
        feature_names: Names of features
        save_dir: Directory to save models
        
    Returns:
        ModelResult for the best model
    """
    print(f"\n{'#'*60}")
    print(f"TRAINING MODEL FOR: {disease_name.upper()}")
    print('#'*60)
    
    config = TrainingConfig(
        test_size=0.2,
        cv_folds=5,
        handle_imbalance=True,
        tune_hyperparameters=True,
        tuning_method='random',
        n_iter=30
    )
    
    trainer = HealthcareModelTrainer(config)
    results = trainer.train_all_models(X, y, feature_names)
    
    # Print comparison
    print("\n" + "="*60)
    print("MODEL COMPARISON:")
    print("="*60)
    print(trainer.get_comparison_report().to_string(index=False))
    
    # Save best model
    best_result = trainer.get_best_model()
    if best_result and save_dir:
        os.makedirs(save_dir, exist_ok=True)
        model_path = os.path.join(save_dir, f'{disease_name}_model.pkl')
        trainer.save_model(best_result, model_path)
    
    return best_result
