"""
=============================================================================
EarlyCare - Advanced Data Cleaner for ML Pipeline
=============================================================================
This module provides comprehensive data cleaning and preprocessing 
capabilities for medical data, including:
- Missing value handling with multiple strategies
- Outlier detection and treatment
- Data validation and quality checks
- Unit normalization and standardization
- Class imbalance handling

Author: EarlyCare ML Team
Version: 2.0.0
=============================================================================
"""

import re
import numpy as np
import pandas as pd
from typing import Dict, List, Any, Tuple, Optional, Union
from collections import defaultdict
from dataclasses import dataclass

# Try importing sklearn and imblearn
try:
    from sklearn.preprocessing import StandardScaler, RobustScaler
    from sklearn.impute import SimpleImputer, KNNImputer
    SKLEARN_AVAILABLE = True
except ImportError:
    SKLEARN_AVAILABLE = False

try:
    from imblearn.over_sampling import SMOTE, ADASYN, RandomOverSampler
    from imblearn.under_sampling import RandomUnderSampler
    from imblearn.combine import SMOTETomek
    IMBLEARN_AVAILABLE = True
except ImportError:
    IMBLEARN_AVAILABLE = False


@dataclass
class CleaningConfig:
    """
    Configuration for data cleaning operations.
    
    Attributes:
        missing_strategy: Strategy for handling missing values
        outlier_method: Method for outlier detection
        outlier_threshold: Threshold for outlier detection
        normalize: Whether to normalize values
        validate: Whether to validate against medical ranges
    """
    missing_strategy: str = 'median'
    outlier_method: str = 'iqr'  # 'iqr', 'zscore', or 'isolation_forest'
    outlier_threshold: float = 1.5  # For IQR method
    zscore_threshold: float = 3.0  # For z-score method
    normalize: bool = True
    validate: bool = True
    handle_outliers: str = 'clip'  # 'clip', 'remove', or 'none'


class DataCleaner:
    """
    Comprehensive data cleaner for medical ML pipeline.
    
    This class handles all aspects of data preprocessing including:
    - Missing value imputation
    - Outlier detection and treatment
    - Data validation
    - Feature scaling
    - Class imbalance handling
    
    Example Usage:
        >>> cleaner = DataCleaner()
        >>> X_clean = cleaner.fit_transform(X_raw)
        >>> X_test_clean = cleaner.transform(X_test_raw)
    """
    
    # Valid medical value ranges (for validation)
    VALID_RANGES = {
        'age': (0, 120),
        'glucose': (20, 700),
        'hba1c': (3.0, 16.0),
        'cholesterol': (50, 500),
        'ldl': (20, 400),
        'hdl': (10, 150),
        'triglycerides': (20, 1000),
        'systolic_bp': (60, 280),
        'diastolic_bp': (30, 180),
        'bmi': (10, 70),
        'creatinine': (0.1, 15),
        'bun': (3, 150),
        'hemoglobin': (3, 22),
        'ast': (1, 1000),
        'alt': (1, 1000),
        'tsh': (0.01, 100),
    }
    
    def __init__(self, config: CleaningConfig = None):
        """
        Initialize the data cleaner.
        
        Args:
            config: Cleaning configuration options
        """
        self.config = config or CleaningConfig()
        self.cleaning_stats = defaultdict(dict)
        self.fitted_params = {}
        self._fitted = False
        
        # Initialize sklearn components if available
        self.scaler = None
        self.imputer = None
        if SKLEARN_AVAILABLE:
            self._init_sklearn_components()
    
    def _init_sklearn_components(self):
        """Initialize sklearn preprocessing components."""
        # Use RobustScaler for medical data (handles outliers better)
        self.scaler = RobustScaler() if self.config.normalize else None
        
        # Initialize imputer based on strategy
        if self.config.missing_strategy == 'mean':
            self.imputer = SimpleImputer(strategy='mean')
        elif self.config.missing_strategy == 'median':
            self.imputer = SimpleImputer(strategy='median')
        elif self.config.missing_strategy == 'knn':
            self.imputer = KNNImputer(n_neighbors=5)
        elif self.config.missing_strategy == 'most_frequent':
            self.imputer = SimpleImputer(strategy='most_frequent')
    
    def fit(self, X: np.ndarray, feature_names: List[str] = None) -> 'DataCleaner':
        """
        Fit the cleaner on training data.
        
        Learns statistics for imputation, scaling, and outlier detection.
        
        Args:
            X: Training data matrix (n_samples, n_features)
            feature_names: Names of features (optional)
            
        Returns:
            Self for method chaining
        """
        self.feature_names = feature_names or [f'feature_{i}' for i in range(X.shape[1])]
        
        # Compute statistics for each feature
        for i, name in enumerate(self.feature_names):
            col = X[:, i]
            valid_values = col[~np.isnan(col)]
            
            if len(valid_values) > 0:
                self.fitted_params[name] = {
                    'mean': np.mean(valid_values),
                    'median': np.median(valid_values),
                    'std': np.std(valid_values),
                    'q1': np.percentile(valid_values, 25),
                    'q3': np.percentile(valid_values, 75),
                    'min': np.min(valid_values),
                    'max': np.max(valid_values),
                }
                
                # Calculate IQR bounds for outlier detection
                q1, q3 = self.fitted_params[name]['q1'], self.fitted_params[name]['q3']
                iqr = q3 - q1
                self.fitted_params[name]['lower_bound'] = q1 - (self.config.outlier_threshold * iqr)
                self.fitted_params[name]['upper_bound'] = q3 + (self.config.outlier_threshold * iqr)
        
        # Fit sklearn components
        if SKLEARN_AVAILABLE:
            # Impute before fitting scaler
            X_imputed = self._impute_missing(X, fit=True)
            if self.scaler is not None:
                self.scaler.fit(X_imputed)
        
        self._fitted = True
        return self
    
    def transform(self, X: np.ndarray) -> np.ndarray:
        """
        Transform data using fitted parameters.
        
        Applies cleaning, imputation, outlier handling, and scaling.
        
        Args:
            X: Data matrix to transform
            
        Returns:
            Cleaned and transformed data
        """
        if not self._fitted:
            raise ValueError("DataCleaner must be fitted before transform. Call fit() first.")
        
        X_clean = X.copy()
        
        # Step 1: Validate values (optional)
        if self.config.validate:
            X_clean = self._validate_values(X_clean)
        
        # Step 2: Handle outliers
        if self.config.handle_outliers != 'none':
            X_clean = self._handle_outliers(X_clean)
        
        # Step 3: Impute missing values
        X_clean = self._impute_missing(X_clean, fit=False)
        
        # Step 4: Scale features
        if self.scaler is not None:
            X_clean = self.scaler.transform(X_clean)
        
        return X_clean
    
    def fit_transform(self, X: np.ndarray, feature_names: List[str] = None) -> np.ndarray:
        """
        Fit and transform in one step.
        
        Args:
            X: Training data matrix
            feature_names: Names of features
            
        Returns:
            Cleaned and transformed data
        """
        self.fit(X, feature_names)
        return self.transform(X)
    
    def _validate_values(self, X: np.ndarray) -> np.ndarray:
        """
        Validate values against medical reference ranges.
        
        Sets out-of-range values to NaN for imputation.
        
        Args:
            X: Data matrix
            
        Returns:
            Validated data with invalid values set to NaN
        """
        X_valid = X.copy()
        
        for i, name in enumerate(self.feature_names):
            if name in self.VALID_RANGES:
                min_val, max_val = self.VALID_RANGES[name]
                col = X_valid[:, i]
                
                # Mark invalid values
                invalid_mask = (col < min_val) | (col > max_val)
                n_invalid = np.sum(invalid_mask)
                
                if n_invalid > 0:
                    X_valid[invalid_mask, i] = np.nan
                    self.cleaning_stats[name]['invalid_values'] = n_invalid
        
        return X_valid
    
    def _handle_outliers(self, X: np.ndarray) -> np.ndarray:
        """
        Handle outliers based on configuration.
        
        Methods:
        - 'clip': Clip outliers to bounds
        - 'remove': Set outliers to NaN (for imputation)
        
        Args:
            X: Data matrix
            
        Returns:
            Data with outliers handled
        """
        X_clean = X.copy()
        
        for i, name in enumerate(self.feature_names):
            if name not in self.fitted_params:
                continue
            
            params = self.fitted_params[name]
            col = X_clean[:, i]
            
            if self.config.outlier_method == 'iqr':
                lower = params['lower_bound']
                upper = params['upper_bound']
            elif self.config.outlier_method == 'zscore':
                mean, std = params['mean'], params['std']
                if std > 0:
                    lower = mean - (self.config.zscore_threshold * std)
                    upper = mean + (self.config.zscore_threshold * std)
                else:
                    continue
            else:
                continue
            
            # Identify outliers
            outlier_mask = (col < lower) | (col > upper)
            n_outliers = np.sum(outlier_mask & ~np.isnan(col))
            
            if n_outliers > 0:
                if self.config.handle_outliers == 'clip':
                    col = np.clip(col, lower, upper)
                    X_clean[:, i] = col
                elif self.config.handle_outliers == 'remove':
                    col[outlier_mask] = np.nan
                    X_clean[:, i] = col
                
                self.cleaning_stats[name]['outliers_handled'] = n_outliers
        
        return X_clean
    
    def _impute_missing(self, X: np.ndarray, fit: bool = False) -> np.ndarray:
        """
        Impute missing values.
        
        Args:
            X: Data matrix
            fit: Whether to fit the imputer
            
        Returns:
            Data with missing values imputed
        """
        # Count missing values
        n_missing = np.sum(np.isnan(X))
        self.cleaning_stats['total']['missing_values'] = n_missing
        
        if n_missing == 0:
            return X
        
        if SKLEARN_AVAILABLE and self.imputer is not None:
            if fit:
                return self.imputer.fit_transform(X)
            else:
                return self.imputer.transform(X)
        else:
            # Manual imputation
            return self._manual_impute(X)
    
    def _manual_impute(self, X: np.ndarray) -> np.ndarray:
        """
        Manual imputation using fitted parameters.
        
        Args:
            X: Data matrix
            
        Returns:
            Imputed data
        """
        X_imputed = X.copy()
        
        for i, name in enumerate(self.feature_names):
            col = X_imputed[:, i]
            missing_mask = np.isnan(col)
            
            if np.any(missing_mask):
                if name in self.fitted_params:
                    fill_value = self.fitted_params[name][self.config.missing_strategy]
                else:
                    # Use column median as fallback
                    valid_values = col[~missing_mask]
                    fill_value = np.median(valid_values) if len(valid_values) > 0 else 0
                
                col[missing_mask] = fill_value
                X_imputed[:, i] = col
        
        return X_imputed
    
    def detect_outliers(self, data: Union[List[float], np.ndarray], 
                       method: str = 'iqr') -> List[int]:
        """
        Detect outliers in a 1D array.
        
        Supports multiple detection methods:
        - 'iqr': Interquartile Range method
        - 'zscore': Z-score method
        
        Args:
            data: 1D array of values
            method: Detection method ('iqr' or 'zscore')
            
        Returns:
            List of outlier indices
        """
        data = np.array(data)
        valid_data = data[~np.isnan(data)]
        
        if len(valid_data) < 4:
            return []
        
        if method == 'zscore':
            mean = np.mean(valid_data)
            std = np.std(valid_data)
            
            if std == 0:
                return []
            
            outliers = []
            for i, value in enumerate(data):
                if not np.isnan(value):
                    z_score = abs((value - mean) / std)
                    if z_score > self.config.zscore_threshold:
                        outliers.append(i)
            
            return outliers
        
        elif method == 'iqr':
            q1 = np.percentile(valid_data, 25)
            q3 = np.percentile(valid_data, 75)
            iqr = q3 - q1
            
            lower_bound = q1 - (self.config.outlier_threshold * iqr)
            upper_bound = q3 + (self.config.outlier_threshold * iqr)
            
            outliers = []
            for i, value in enumerate(data):
                if not np.isnan(value):
                    if value < lower_bound or value > upper_bound:
                        outliers.append(i)
            
            return outliers
        
        return []
    
    def remove_duplicates(self, data: List[Dict]) -> List[Dict]:
        """
        Remove duplicate records from data.
        
        Args:
            data: List of data records (dictionaries)
            
        Returns:
            Deduplicated list
        """
        seen = set()
        unique_data = []
        
        for record in data:
            # Create hashable representation
            try:
                record_hash = hash(tuple(sorted(
                    (k, str(v)) for k, v in record.items()
                )))
            except TypeError:
                # Fallback for unhashable types
                record_hash = hash(str(record))
            
            if record_hash not in seen:
                seen.add(record_hash)
                unique_data.append(record)
        
        removed = len(data) - len(unique_data)
        self.cleaning_stats['total']['duplicates_removed'] = removed
        
        return unique_data
    
    def handle_class_imbalance(self, X: np.ndarray, y: np.ndarray,
                               method: str = 'smote',
                               random_state: int = 42) -> Tuple[np.ndarray, np.ndarray]:
        """
        Handle class imbalance using various sampling techniques.
        
        Methods:
        - 'smote': Synthetic Minority Over-sampling Technique
        - 'adasyn': Adaptive Synthetic Sampling
        - 'random_over': Random oversampling
        - 'random_under': Random undersampling
        - 'smote_tomek': SMOTE + Tomek links cleaning
        
        Args:
            X: Feature matrix
            y: Labels
            method: Sampling method
            random_state: Random seed
            
        Returns:
            Tuple of (X_resampled, y_resampled)
        """
        if not IMBLEARN_AVAILABLE:
            print("Warning: imbalanced-learn not available. Returning original data.")
            return X, y
        
        # Calculate original class distribution
        unique, counts = np.unique(y, return_counts=True)
        self.cleaning_stats['class_imbalance'] = {
            'original_distribution': dict(zip(unique.tolist(), counts.tolist()))
        }
        
        # Select sampler
        if method == 'smote':
            sampler = SMOTE(random_state=random_state)
        elif method == 'adasyn':
            sampler = ADASYN(random_state=random_state)
        elif method == 'random_over':
            sampler = RandomOverSampler(random_state=random_state)
        elif method == 'random_under':
            sampler = RandomUnderSampler(random_state=random_state)
        elif method == 'smote_tomek':
            sampler = SMOTETomek(random_state=random_state)
        else:
            raise ValueError(f"Unknown sampling method: {method}")
        
        # Apply sampling
        try:
            X_resampled, y_resampled = sampler.fit_resample(X, y)
            
            # Record new distribution
            unique_new, counts_new = np.unique(y_resampled, return_counts=True)
            self.cleaning_stats['class_imbalance']['resampled_distribution'] = dict(
                zip(unique_new.tolist(), counts_new.tolist())
            )
            
            return X_resampled, y_resampled
        
        except Exception as e:
            print(f"Warning: Sampling failed ({str(e)}). Returning original data.")
            return X, y
    
    def remove_special_characters(self, text: str) -> str:
        """
        Remove special characters from text.
        
        Keeps alphanumeric characters, spaces, and dots.
        
        Args:
            text: Input text
            
        Returns:
            Cleaned text
        """
        if not text or not isinstance(text, str):
            return ""
        
        # Keep alphanumeric, spaces, dots, and hyphens
        cleaned = re.sub(r'[^a-zA-Z0-9\s.\-]', '', text)
        return ' '.join(cleaned.split())  # Normalize whitespace
    
    def standardize_units(self, value: float, from_unit: str, to_unit: str,
                         parameter: str = None) -> float:
        """
        Convert values between units.
        
        Args:
            value: Numeric value
            from_unit: Source unit
            to_unit: Target unit
            parameter: Parameter name (for context-specific conversions)
            
        Returns:
            Converted value
        """
        # Conversion factors
        conversions = {
            ('mg/dL', 'mmol/L'): {
                'glucose': 0.0555,
                'cholesterol': 0.0259,
                'default': 0.0555
            },
            ('mmol/L', 'mg/dL'): {
                'glucose': 18.018,
                'cholesterol': 38.67,
                'default': 18.018
            },
            ('g/L', 'g/dL'): {'default': 0.1},
            ('g/dL', 'g/L'): {'default': 10},
        }
        
        key = (from_unit, to_unit)
        if key in conversions:
            factors = conversions[key]
            factor = factors.get(parameter, factors.get('default', 1.0))
            return value * factor
        
        return value
    
    def validate_medical_value(self, parameter: str, value: float) -> bool:
        """
        Validate if a value is within reasonable medical ranges.
        
        Args:
            parameter: Parameter name
            value: Value to validate
            
        Returns:
            True if valid, False otherwise
        """
        if parameter not in self.VALID_RANGES:
            return True  # Unknown parameter, assume valid
        
        min_val, max_val = self.VALID_RANGES[parameter]
        return min_val <= value <= max_val
    
    def clean_report_data(self, raw_data: Dict) -> Dict:
        """
        Complete cleaning pipeline for a single report's data.
        
        Args:
            raw_data: Raw extracted data dictionary
            
        Returns:
            Cleaned data dictionary
        """
        cleaned = {}
        
        for key, value in raw_data.items():
            # Handle non-numeric data
            if not isinstance(value, (int, float)):
                if isinstance(value, str):
                    value = self.remove_special_characters(value)
                elif isinstance(value, dict) and 'value' in value:
                    # Extract value from nested structure
                    value = value.get('value')
                cleaned[key] = value
                continue
            
            # Validate medical value
            param_name = key.lower().replace(' ', '_')
            if self.validate_medical_value(param_name, value):
                cleaned[key] = value
            else:
                # Mark as potentially invalid but keep
                cleaned[key] = value
                cleaned[f'{key}_validation'] = 'out_of_range'
        
        return cleaned
    
    def get_cleaning_stats(self) -> Dict[str, Any]:
        """
        Get cleaning statistics from the last operation.
        
        Returns:
            Dictionary of cleaning statistics
        """
        return dict(self.cleaning_stats)
    
    def get_data_quality_report(self, X: np.ndarray, 
                                feature_names: List[str] = None) -> pd.DataFrame:
        """
        Generate comprehensive data quality report.
        
        Args:
            X: Data matrix
            feature_names: Names of features
            
        Returns:
            DataFrame with quality metrics for each feature
        """
        if feature_names is None:
            feature_names = [f'feature_{i}' for i in range(X.shape[1])]
        
        report_data = []
        
        for i, name in enumerate(feature_names):
            col = X[:, i]
            valid_values = col[~np.isnan(col)]
            
            row = {
                'feature': name,
                'count': len(col),
                'missing': np.sum(np.isnan(col)),
                'missing_pct': np.mean(np.isnan(col)) * 100,
                'mean': np.mean(valid_values) if len(valid_values) > 0 else np.nan,
                'std': np.std(valid_values) if len(valid_values) > 0 else np.nan,
                'min': np.min(valid_values) if len(valid_values) > 0 else np.nan,
                'max': np.max(valid_values) if len(valid_values) > 0 else np.nan,
                'median': np.median(valid_values) if len(valid_values) > 0 else np.nan,
            }
            
            # Detect outliers
            outliers = self.detect_outliers(col)
            row['n_outliers'] = len(outliers)
            row['outlier_pct'] = len(outliers) / len(col) * 100 if len(col) > 0 else 0
            
            report_data.append(row)
        
        return pd.DataFrame(report_data)

