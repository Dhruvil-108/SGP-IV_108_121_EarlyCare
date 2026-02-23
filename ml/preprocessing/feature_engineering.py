"""
=============================================================================
EarlyCare - Feature Engineering Module
=============================================================================
This module handles the transformation of extracted medical data into
features suitable for machine learning models. It includes:
- Feature extraction from NLP output
- Feature scaling and normalization
- Feature selection techniques
- Handling of missing values
- Creation of derived features

Author: EarlyCare ML Team
Version: 1.0.0
=============================================================================
"""

import numpy as np
import pandas as pd
from typing import Dict, List, Tuple, Optional, Any, Union
from dataclasses import dataclass, field
from collections import defaultdict

# Try importing sklearn components
try:
    from sklearn.preprocessing import StandardScaler, MinMaxScaler, RobustScaler
    from sklearn.feature_selection import (
        SelectKBest, f_classif, mutual_info_classif,
        RFE, VarianceThreshold
    )
    from sklearn.impute import SimpleImputer, KNNImputer
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False
    print("Warning: scikit-learn not available. Some features will be limited.")


@dataclass
class FeatureConfig:
    """
    Configuration for feature engineering.
    
    Attributes:
        feature_names: List of feature names in order
        scaling_method: Method for scaling ('standard', 'minmax', 'robust', 'none')
        handle_missing: Strategy for missing values ('mean', 'median', 'zero', 'knn')
        create_derived: Whether to create derived features
        feature_selection: Method for feature selection (None, 'variance', 'kbest', 'rfe')
        n_features: Number of features to select (if using selection)
    """
    feature_names: List[str] = field(default_factory=list)
    scaling_method: str = 'standard'
    handle_missing: str = 'median'
    create_derived: bool = True
    feature_selection: Optional[str] = None
    n_features: int = 10


class MedicalFeatureEngineer:
    """
    Feature engineering pipeline for medical data.
    
    This class transforms raw extracted medical parameters into
    ML-ready features with proper scaling, imputation, and selection.
    
    Example Usage:
        >>> engineer = MedicalFeatureEngineer()
        >>> features = engineer.transform_to_features(extracted_params)
        >>> feature_vector = engineer.to_feature_vector(features)
    """
    
    # Standard feature names in expected order for ML models
    STANDARD_FEATURES = [
        'age', 'glucose', 'hba1c', 'cholesterol', 'ldl', 'hdl',
        'triglycerides', 'systolic_bp', 'diastolic_bp', 'bmi',
        'creatinine', 'bun', 'hemoglobin', 'ast', 'alt', 'tsh'
    ]
    
    # Feature statistics for standardization (based on medical data)
    FEATURE_STATISTICS = {
        'age': {'mean': 50, 'std': 15, 'min': 18, 'max': 100},
        'glucose': {'mean': 100, 'std': 30, 'min': 50, 'max': 400},
        'hba1c': {'mean': 5.5, 'std': 1.0, 'min': 3.5, 'max': 14},
        'cholesterol': {'mean': 200, 'std': 40, 'min': 100, 'max': 400},
        'ldl': {'mean': 120, 'std': 35, 'min': 40, 'max': 250},
        'hdl': {'mean': 50, 'std': 15, 'min': 20, 'max': 100},
        'triglycerides': {'mean': 150, 'std': 80, 'min': 30, 'max': 600},
        'systolic_bp': {'mean': 120, 'std': 18, 'min': 80, 'max': 220},
        'diastolic_bp': {'mean': 80, 'std': 12, 'min': 50, 'max': 140},
        'bmi': {'mean': 26, 'std': 5, 'min': 15, 'max': 50},
        'creatinine': {'mean': 1.0, 'std': 0.3, 'min': 0.4, 'max': 5.0},
        'bun': {'mean': 15, 'std': 6, 'min': 5, 'max': 80},
        'hemoglobin': {'mean': 14, 'std': 2, 'min': 5, 'max': 20},
        'ast': {'mean': 30, 'std': 15, 'min': 5, 'max': 200},
        'alt': {'mean': 30, 'std': 20, 'min': 5, 'max': 200},
        'tsh': {'mean': 2.5, 'std': 1.5, 'min': 0.1, 'max': 15},
    }
    
    def __init__(self, config: FeatureConfig = None):
        """
        Initialize the feature engineer.
        
        Args:
            config: Feature engineering configuration
        """
        self.config = config or FeatureConfig(feature_names=self.STANDARD_FEATURES)
        
        # Initialize scalers and imputers
        self.scaler = None
        self.imputer = None
        self.selector = None
        self._fitted = False
        
        if SKLEARN_AVAILABLE:
            self._init_sklearn_components()
        
        # Track feature statistics
        self.feature_stats = defaultdict(dict)
    
    def _init_sklearn_components(self):
        """Initialize sklearn components based on config."""
        # Initialize scaler
        if self.config.scaling_method == 'standard':
            self.scaler = StandardScaler()
        elif self.config.scaling_method == 'minmax':
            self.scaler = MinMaxScaler()
        elif self.config.scaling_method == 'robust':
            self.scaler = RobustScaler()
        
        # Initialize imputer
        if self.config.handle_missing == 'mean':
            self.imputer = SimpleImputer(strategy='mean')
        elif self.config.handle_missing == 'median':
            self.imputer = SimpleImputer(strategy='median')
        elif self.config.handle_missing == 'knn':
            self.imputer = KNNImputer(n_neighbors=5)
        elif self.config.handle_missing == 'zero':
            self.imputer = SimpleImputer(strategy='constant', fill_value=0)
    
    def transform_to_features(self, extracted_params: Dict[str, Any]) -> Dict[str, float]:
        """
        Transform extracted medical parameters to feature dictionary.
        
        Handles various input formats from NLP extraction pipeline
        and normalizes them to consistent feature representation.
        
        Args:
            extracted_params: Dictionary of extracted parameters
                             Can be nested (with 'value' key) or flat
        
        Returns:
            Dictionary mapping feature names to float values
        """
        features = {}
        
        for param_name, param_data in extracted_params.items():
            # Normalize parameter name
            feature_name = self._normalize_feature_name(param_name)
            
            # Extract value from various formats
            if isinstance(param_data, dict):
                value = param_data.get('value', param_data.get('raw_value'))
            else:
                value = param_data
            
            # Convert to float
            if value is not None:
                try:
                    features[feature_name] = float(value)
                except (ValueError, TypeError):
                    continue
        
        # Create derived features if enabled
        if self.config.create_derived:
            derived = self._create_derived_features(features)
            features.update(derived)
        
        return features
    
    def _normalize_feature_name(self, name: str) -> str:
        """
        Normalize feature name to standard format.
        
        Args:
            name: Raw feature name
            
        Returns:
            Normalized feature name
        """
        # Lowercase and replace spaces/hyphens with underscores
        normalized = name.lower().replace(' ', '_').replace('-', '_')
        
        # Map common variations
        name_mapping = {
            'fbs': 'glucose',
            'fasting_blood_sugar': 'glucose',
            'blood_sugar': 'glucose',
            'hemoglobin_a1c': 'hba1c',
            'a1c': 'hba1c',
            'total_cholesterol': 'cholesterol',
            'ldl_cholesterol': 'ldl',
            'hdl_cholesterol': 'hdl',
            'blood_pressure_systolic': 'systolic_bp',
            'blood_pressure_diastolic': 'diastolic_bp',
            'systolic': 'systolic_bp',
            'diastolic': 'diastolic_bp',
            'body_mass_index': 'bmi',
            'blood_urea_nitrogen': 'bun',
            'hgb': 'hemoglobin',
            'hb': 'hemoglobin',
            'sgot': 'ast',
            'sgpt': 'alt',
        }
        
        return name_mapping.get(normalized, normalized)
    
    def _create_derived_features(self, features: Dict[str, float]) -> Dict[str, float]:
        """
        Create derived/engineered features from base features.
        
        Derived features can capture important medical relationships
        that aren't directly measured.
        
        Args:
            features: Dictionary of base features
            
        Returns:
            Dictionary of derived features
        """
        derived = {}
        
        # Cholesterol ratio (Total/HDL) - indicator of cardiovascular risk
        if 'cholesterol' in features and 'hdl' in features and features['hdl'] > 0:
            derived['chol_hdl_ratio'] = features['cholesterol'] / features['hdl']
        
        # LDL/HDL ratio
        if 'ldl' in features and 'hdl' in features and features['hdl'] > 0:
            derived['ldl_hdl_ratio'] = features['ldl'] / features['hdl']
        
        # Non-HDL cholesterol
        if 'cholesterol' in features and 'hdl' in features:
            derived['non_hdl_cholesterol'] = features['cholesterol'] - features['hdl']
        
        # Triglyceride/HDL ratio (insulin resistance indicator)
        if 'triglycerides' in features and 'hdl' in features and features['hdl'] > 0:
            derived['tg_hdl_ratio'] = features['triglycerides'] / features['hdl']
        
        # Pulse pressure
        if 'systolic_bp' in features and 'diastolic_bp' in features:
            derived['pulse_pressure'] = features['systolic_bp'] - features['diastolic_bp']
        
        # Mean arterial pressure (MAP)
        if 'systolic_bp' in features and 'diastolic_bp' in features:
            derived['mean_arterial_pressure'] = (
                features['diastolic_bp'] + 
                (features['systolic_bp'] - features['diastolic_bp']) / 3
            )
        
        # BUN/Creatinine ratio (kidney function indicator)
        if 'bun' in features and 'creatinine' in features and features['creatinine'] > 0:
            derived['bun_creatinine_ratio'] = features['bun'] / features['creatinine']
        
        # AST/ALT ratio (liver disease indicator)
        if 'ast' in features and 'alt' in features and features['alt'] > 0:
            derived['ast_alt_ratio'] = features['ast'] / features['alt']
        
        # Glucose risk flag (binary feature)
        if 'glucose' in features:
            derived['high_glucose_flag'] = 1.0 if features['glucose'] >= 126 else 0.0
        
        # HbA1c risk flag
        if 'hba1c' in features:
            derived['high_hba1c_flag'] = 1.0 if features['hba1c'] >= 6.5 else 0.0
        
        # BMI category (ordinal feature)
        if 'bmi' in features:
            bmi = features['bmi']
            if bmi < 18.5:
                derived['bmi_category'] = 0.0  # Underweight
            elif bmi < 25:
                derived['bmi_category'] = 1.0  # Normal
            elif bmi < 30:
                derived['bmi_category'] = 2.0  # Overweight
            else:
                derived['bmi_category'] = 3.0  # Obese
        
        return derived
    
    def to_feature_vector(self, features: Dict[str, float], 
                         feature_order: List[str] = None) -> np.ndarray:
        """
        Convert feature dictionary to numpy array.
        
        Args:
            features: Dictionary of features
            feature_order: Order of features in the vector (uses config if None)
            
        Returns:
            1D numpy array of feature values
        """
        if feature_order is None:
            feature_order = self.config.feature_names or self.STANDARD_FEATURES
        
        vector = []
        for feature_name in feature_order:
            if feature_name in features:
                vector.append(features[feature_name])
            else:
                # Use default value (will be imputed later)
                vector.append(np.nan)
        
        return np.array(vector)
    
    def fit(self, X: np.ndarray, y: np.ndarray = None):
        """
        Fit the feature engineering pipeline.
        
        Args:
            X: Training feature matrix (n_samples, n_features)
            y: Training labels (for feature selection)
        """
        if not SKLEARN_AVAILABLE:
            print("Warning: sklearn not available. Fit operation skipped.")
            return self
        
        # Impute missing values
        if self.imputer is not None:
            X_imputed = self.imputer.fit_transform(X)
        else:
            X_imputed = np.nan_to_num(X)
        
        # Fit scaler
        if self.scaler is not None:
            self.scaler.fit(X_imputed)
        
        # Fit feature selector if configured
        if self.config.feature_selection and y is not None:
            self._fit_feature_selector(X_imputed, y)
        
        self._fitted = True
        return self
    
    def transform(self, X: np.ndarray) -> np.ndarray:
        """
        Transform features using fitted pipeline.
        
        Args:
            X: Feature matrix (n_samples, n_features)
            
        Returns:
            Transformed feature matrix
        """
        if not SKLEARN_AVAILABLE:
            return self._manual_transform(X)
        
        # Impute missing values
        if self.imputer is not None and self._fitted:
            X_transformed = self.imputer.transform(X)
        else:
            X_transformed = np.nan_to_num(X)
        
        # Scale features
        if self.scaler is not None and self._fitted:
            X_transformed = self.scaler.transform(X_transformed)
        
        # Apply feature selection
        if self.selector is not None and self._fitted:
            X_transformed = self.selector.transform(X_transformed)
        
        return X_transformed
    
    def fit_transform(self, X: np.ndarray, y: np.ndarray = None) -> np.ndarray:
        """
        Fit and transform features.
        
        Args:
            X: Feature matrix
            y: Labels (for feature selection)
            
        Returns:
            Transformed feature matrix
        """
        self.fit(X, y)
        return self.transform(X)
    
    def _manual_transform(self, X: np.ndarray) -> np.ndarray:
        """
        Manual transformation without sklearn.
        
        Uses predefined statistics for standardization.
        
        Args:
            X: Feature matrix
            
        Returns:
            Transformed matrix
        """
        X_transformed = np.copy(X)
        
        feature_names = self.config.feature_names or self.STANDARD_FEATURES
        
        for i, feature_name in enumerate(feature_names):
            if i >= X.shape[1]:
                break
            
            if feature_name in self.FEATURE_STATISTICS:
                stats = self.FEATURE_STATISTICS[feature_name]
                
                # Handle missing values with median
                col = X_transformed[:, i]
                mask = np.isnan(col)
                if mask.any():
                    col[mask] = stats['mean']
                
                # Standardize
                if self.config.scaling_method == 'standard':
                    X_transformed[:, i] = (col - stats['mean']) / stats['std']
                elif self.config.scaling_method == 'minmax':
                    X_transformed[:, i] = (col - stats['min']) / (stats['max'] - stats['min'])
        
        return X_transformed
    
    def _fit_feature_selector(self, X: np.ndarray, y: np.ndarray):
        """Fit feature selector based on configuration."""
        if self.config.feature_selection == 'variance':
            self.selector = VarianceThreshold(threshold=0.01)
            self.selector.fit(X)
        elif self.config.feature_selection == 'kbest':
            self.selector = SelectKBest(f_classif, k=self.config.n_features)
            self.selector.fit(X, y)
        elif self.config.feature_selection == 'mutual_info':
            self.selector = SelectKBest(mutual_info_classif, k=self.config.n_features)
            self.selector.fit(X, y)
    
    def get_feature_importance(self, model) -> Dict[str, float]:
        """
        Extract feature importance from a trained model.
        
        Args:
            model: Trained sklearn model with feature_importances_ attribute
            
        Returns:
            Dictionary mapping feature names to importance scores
        """
        if not hasattr(model, 'feature_importances_'):
            return {}
        
        importances = model.feature_importances_
        feature_names = self.config.feature_names or self.STANDARD_FEATURES
        
        # If feature selection was applied, use selected features
        if self.selector is not None:
            selected_mask = self.selector.get_support()
            feature_names = [f for f, s in zip(feature_names, selected_mask) if s]
        
        return dict(zip(feature_names[:len(importances)], importances))


class DatasetBuilder:
    """
    Build ML-ready datasets from various data sources.
    
    This class handles:
    - Combining NLP-extracted features with Kaggle datasets
    - Train/test splitting with stratification
    - Data augmentation for imbalanced classes
    - Feature matrix construction
    """
    
    def __init__(self, feature_engineer: MedicalFeatureEngineer = None):
        """
        Initialize the dataset builder.
        
        Args:
            feature_engineer: Feature engineering instance
        """
        self.feature_engineer = feature_engineer or MedicalFeatureEngineer()
        self.datasets = {}
    
    def load_kaggle_dataset(self, filepath: str, target_column: str,
                           feature_columns: List[str] = None) -> Tuple[np.ndarray, np.ndarray]:
        """
        Load and preprocess a Kaggle dataset.
        
        Args:
            filepath: Path to CSV file
            target_column: Name of target/label column
            feature_columns: List of feature column names (None = all except target)
            
        Returns:
            Tuple of (X, y) arrays
        """
        # Load data
        df = pd.read_csv(filepath)
        
        # Determine feature columns
        if feature_columns is None:
            feature_columns = [c for c in df.columns if c != target_column]
        
        # Extract features and target
        X = df[feature_columns].values
        y = df[target_column].values
        
        # Store column names for reference
        self.datasets[filepath] = {
            'feature_columns': feature_columns,
            'target_column': target_column,
            'n_samples': len(df)
        }
        
        return X, y
    
    def combine_with_nlp_features(self, kaggle_X: np.ndarray, 
                                  nlp_features: List[Dict[str, float]],
                                  kaggle_feature_names: List[str]) -> np.ndarray:
        """
        Combine Kaggle dataset features with NLP-extracted features.
        
        Maps NLP features to corresponding Kaggle columns when available,
        fills missing values appropriately.
        
        Args:
            kaggle_X: Kaggle feature matrix
            nlp_features: List of NLP feature dictionaries
            kaggle_feature_names: Names of Kaggle features
            
        Returns:
            Combined feature matrix
        """
        combined = []
        
        for i, nlp_dict in enumerate(nlp_features):
            if i < len(kaggle_X):
                # Start with Kaggle features
                row = kaggle_X[i].copy()
                
                # Override with NLP features where available
                for j, feat_name in enumerate(kaggle_feature_names):
                    normalized_name = self.feature_engineer._normalize_feature_name(feat_name)
                    if normalized_name in nlp_dict:
                        row[j] = nlp_dict[normalized_name]
                
                combined.append(row)
        
        return np.array(combined)
    
    def create_train_test_split(self, X: np.ndarray, y: np.ndarray,
                               test_size: float = 0.2,
                               stratify: bool = True,
                               random_state: int = 42) -> Tuple:
        """
        Create stratified train/test split.
        
        Args:
            X: Feature matrix
            y: Labels
            test_size: Proportion for test set
            stratify: Whether to stratify split
            random_state: Random seed
            
        Returns:
            Tuple of (X_train, X_test, y_train, y_test)
        """
        from sklearn.model_selection import train_test_split
        
        stratify_param = y if stratify else None
        
        return train_test_split(
            X, y,
            test_size=test_size,
            stratify=stratify_param,
            random_state=random_state
        )


def create_feature_matrix(extracted_reports: List[Dict[str, Any]],
                         feature_names: List[str] = None) -> np.ndarray:
    """
    Convenience function to create feature matrix from extracted reports.
    
    Args:
        extracted_reports: List of dictionaries with extracted parameters
        feature_names: Order of features (uses standard if None)
        
    Returns:
        Feature matrix (n_samples, n_features)
    """
    engineer = MedicalFeatureEngineer()
    
    if feature_names is None:
        feature_names = MedicalFeatureEngineer.STANDARD_FEATURES
    
    rows = []
    for report in extracted_reports:
        features = engineer.transform_to_features(report)
        vector = engineer.to_feature_vector(features, feature_names)
        rows.append(vector)
    
    return np.array(rows)
