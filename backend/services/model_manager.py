"""
=============================================================================
Optimized Model Manager - Global Model & Scaler Caching
=============================================================================
Singleton pattern for loading and caching ML model artifacts.
- Loads models once at startup (not per request)
- Caches future-risk model artifacts in memory
- Supports batch predictions
- Optimized parameter standardization

Author: EarlyCare Team
Version: 2.0.0
=============================================================================
"""

import os
import logging
from typing import Dict, List, Tuple, Optional, Any
from threading import Lock
from joblib import load

logger = logging.getLogger(__name__)


class ModelManager:
    """
    Singleton class for managing ML model artifact lifecycle.
    
    Features:
    - Global model caching (load once)
    - Artifact memory caching
    - Thread-safe singleton
    - Parameter standardization
    - Batch prediction support
    """
    
    _instance = None
    _lock = Lock()
    
    # Standard parameter mapping (maps legacy names to canonical names)
    PARAMETER_MAPPING = {
        # Glucose variants
        'glucose': 'glucose',
        'fasting_glucose': 'glucose',
        'blood_glucose': 'glucose',
        'random_glucose': 'glucose',
        'serum_glucose': 'glucose',
        
        # HbA1c variants
        'hba1c': 'hba1c',
        'hba1c_level': 'hba1c',
        'glycated_hemoglobin': 'hba1c',
        
        # Postprandial variants
        'postprandial_glucose': 'postprandial_glucose',
        'ppbs': 'postprandial_glucose',
        'post_meal_glucose': 'postprandial_glucose',
        
        # Insulin variants
        'insulin': 'fasting_insulin',
        'fasting_insulin': 'fasting_insulin',
        'serum_insulin': 'fasting_insulin',
        
        # Cholesterol variants
        'cholesterol': 'cholesterol',
        'total_cholesterol': 'cholesterol',
        'serum_cholesterol': 'cholesterol',
        
        # LDL variants
        'ldl': 'ldl',
        'ldl_cholesterol': 'ldl',
        'low_density_lipoprotein': 'ldl',
        
        # HDL variants
        'hdl': 'hdl',
        'hdl_cholesterol': 'hdl',
        'high_density_lipoprotein': 'hdl',
        
        # Triglycerides variants
        'triglycerides': 'triglycerides',
        'serum_triglycerides': 'triglycerides',
        
        # Systolic BP variants
        'systolic_bp': 'systolic_bp',
        'blood_pressure_systolic': 'systolic_bp',
        'systolic_blood_pressure': 'systolic_bp',
        'sbp': 'systolic_bp',
        
        # Diastolic BP variants
        'diastolic_bp': 'diastolic_bp',
        'blood_pressure_diastolic': 'diastolic_bp',
        'diastolic_blood_pressure': 'diastolic_bp',
        'dbp': 'diastolic_bp',
        
        # BMI variants
        'bmi': 'bmi',
        'body_mass_index': 'bmi',
        
        # Troponin variants
        'troponin': 'troponin',
        'serum_troponin': 'troponin',
        
        # CRP variants
        'hs_crp': 'hs_crp',
        'high_sensitivity_crp': 'hs_crp',
        'crp': 'hs_crp',
        'c_reactive_protein': 'hs_crp',
        
        # Other common variants
        'sodium': 'sodium',
        'serum_sodium': 'sodium',
        'potassium': 'potassium',
        'serum_potassium': 'potassium',
        'creatinine': 'creatinine',
        'serum_creatinine': 'creatinine',
        'pulse_rate': 'pulse_rate',
        'heart_rate': 'pulse_rate',
        'age': 'age',
    }
    
    def __new__(cls):
        """Implement singleton pattern."""
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._initialized = False
        return cls._instance
    
    def __init__(self):
        """Initialize model manager (called only once)."""
        if self._initialized:
            return
        
        self.models: Dict[str, Any] = {}
        self.scalers: Dict[str, Any] = {}
        self.feature_names: Dict[str, List[str]] = {}
        self.models_path = None
        self._initialized = True
        
        logger.info("ModelManager initialized")
    
    def initialize(self, models_path: str) -> None:
        """
        Load all models and scalers from disk (call once at app startup).
        
        Args:
            models_path: Path to directory containing model files
        """
        if self.models:
            logger.info("Models already loaded, skipping initialization")
            return
        
        self.models_path = models_path
        self._load_models()
        logger.info(f"Loaded {len(self.models)} future-risk model artifacts")
    
    def _load_models(self) -> None:
        """Load future-risk regression model artifacts from disk."""
        diseases = ['diabetes', 'heart_disease', 'hypertension', 'cholesterol']

        for disease in diseases:
            artifact_file = os.path.join(self.models_path, f'{disease}_future_risk.joblib')

            if os.path.exists(artifact_file):
                try:
                    self.models[disease] = load(artifact_file)
                    logger.info(f"Loaded {disease} future-risk model artifact")
                except Exception as e:
                    logger.error(f"Error loading {disease} future-risk artifact: {e}")
    
    @staticmethod
    def standardize_parameters(parameters: Dict[str, Any]) -> Dict[str, Any]:
        """
        Standardize parameter names to canonical form.
        
        Maps all parameter variants to standard names.
        Handles both nested dicts and flat values.
        
        Args:
            parameters: Dictionary with potentially non-standard parameter names
            
        Returns:
            Dictionary with standardized parameter names
        """
        standardized = {}
        
        for key, value in parameters.items():
            # Convert key to lowercase for matching
            key_lower = key.lower().strip()
            
            # Find canonical name
            canonical_key = ModelManager.PARAMETER_MAPPING.get(key_lower, key_lower)
            
            # Extract value if nested dict
            if isinstance(value, dict) and 'value' in value:
                standardized[canonical_key] = value['value']
            else:
                standardized[canonical_key] = value
        
        return standardized
    
    @staticmethod
    def get_param_value(
        parameters: Dict[str, Any],
        key: str,
        default: float = 0,
        standardize: bool = True
    ) -> float:
        """
        Safely extract parameter value with standardization.
        
        Args:
            parameters: Dictionary of parameters (can be non-standardized)
            key: Parameter key to extract
            default: Default value if not found
            standardize: Whether to standardize param names first
            
        Returns:
            Float value of parameter
        """
        if standardize:
            parameters = ModelManager.standardize_parameters(parameters)
        
        if key not in parameters:
            return default
        
        value = parameters[key]
        
        if value is None:
            return default
        
        try:
            return float(value)
        except (ValueError, TypeError):
            return default
    
    def get_model(self, disease: str) -> Optional[Any]:
        """Get cached model by disease name."""
        return self.models.get(disease)
    
    def get_scaler(self, disease: str) -> Optional[Any]:
        """Get cached scaler by disease name (legacy compatibility, may be None)."""
        return self.scalers.get(disease)
    
    def get_available_diseases(self) -> List[str]:
        """Get list of available disease models."""
        return list(self.models.keys())
    
    def is_ready(self) -> bool:
        """Check if model artifacts are loaded and ready."""
        return len(self.models) > 0


# Singleton instance
_model_manager = ModelManager()


def get_model_manager() -> ModelManager:
    """Get global model manager instance."""
    return _model_manager
