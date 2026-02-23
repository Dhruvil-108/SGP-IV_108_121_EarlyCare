"""
=============================================================================
EarlyCare - Healthcare Risk Predictor (Inference Module)
=============================================================================

This module provides the inference layer for the EarlyCare ML pipeline.
It integrates NLP-based text extraction with trained ML models to generate
disease risk predictions from medical reports.

ARCHITECTURE:
    Medical Report Text → NLP Pipeline → Feature Extraction → ML Models → Risk Prediction

SUPPORTED DISEASES:
    - Diabetes (Type 2)
    - Heart Disease (Cardiovascular)
    - Hypertension

USAGE:
    # Basic prediction from features
    predictor = HealthcareRiskPredictor(models_path='../models')
    result = predictor.predict_from_features(features_dict)
    
    # Prediction from raw medical report text
    result = predictor.predict_from_text(medical_report_text)

Author: EarlyCare Team (Charusat CSPIT)
Version: 2.0.0
"""

import pickle
import os
import json
import numpy as np
from typing import Dict, List, Tuple, Optional, Any, Union
from dataclasses import dataclass, field
from datetime import datetime
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# =============================================================================
# TRY IMPORTING NLP MODULES (may not be available in all contexts)
# =============================================================================

try:
    import sys
    sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
    from nlp.text_preprocessor import MedicalTextPreprocessor, MedicalValueExtractor
    from nlp.entity_extractor import MedicalEntityExtractor
    from nlp.keyword_patterns import (
        NORMAL_RANGES, HIGH_RISK_THRESHOLDS,
        validate_medical_value, get_risk_assessment
    )
    from preprocessing.feature_engineering import MedicalFeatureEngineer, FeatureConfig
    NLP_AVAILABLE = True
    logger.info("NLP modules loaded successfully")
except ImportError as e:
    NLP_AVAILABLE = False
    logger.warning(f"NLP modules not available: {e}")


# =============================================================================
# DATA CLASSES FOR STRUCTURED RESULTS
# =============================================================================

@dataclass
class RiskPrediction:
    """
    Structured container for a single disease risk prediction.
    
    Attributes:
        disease: Name of the disease (diabetes, heart_disease, hypertension)
        risk_score: Probability score (0.0 to 1.0)
        risk_level: Categorical level (Low, Medium, High, Critical)
        confidence: Model confidence in the prediction
        contributing_factors: List of factors that increase risk
        recommendations: List of recommended actions
    """
    disease: str
    risk_score: float
    risk_level: str
    confidence: float = 0.0
    contributing_factors: List[str] = field(default_factory=list)
    recommendations: List[str] = field(default_factory=list)
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization."""
        return {
            'disease': self.disease,
            'risk_score': round(self.risk_score, 4),
            'risk_level': self.risk_level,
            'confidence': round(self.confidence, 4),
            'contributing_factors': self.contributing_factors,
            'recommendations': self.recommendations
        }


@dataclass
class PredictionResult:
    """
    Complete prediction result containing all disease predictions.
    
    Attributes:
        predictions: Dictionary of RiskPrediction objects by disease
        extracted_values: Raw values extracted from text
        feature_vector: Processed feature vector used for prediction
        overall_health_score: Combined health assessment score
        timestamp: When prediction was made
        metadata: Additional information about the prediction
    """
    predictions: Dict[str, RiskPrediction]
    extracted_values: Dict[str, Any] = field(default_factory=dict)
    feature_vector: Dict[str, float] = field(default_factory=dict)
    overall_health_score: float = 0.0
    timestamp: str = field(default_factory=lambda: datetime.now().isoformat())
    metadata: Dict[str, Any] = field(default_factory=dict)
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for JSON serialization."""
        return {
            'predictions': {k: v.to_dict() for k, v in self.predictions.items()},
            'extracted_values': self.extracted_values,
            'feature_vector': self.feature_vector,
            'overall_health_score': round(self.overall_health_score, 2),
            'timestamp': self.timestamp,
            'metadata': self.metadata
        }


# =============================================================================
# RISK LEVEL DETERMINATION
# =============================================================================

def get_risk_level(score: float) -> str:
    """
    Convert numeric risk score to categorical level.
    
    Risk Level Thresholds (based on clinical guidelines):
        - Low: 0.0 - 0.29 (minimal intervention needed)
        - Medium: 0.30 - 0.59 (lifestyle modifications recommended)
        - High: 0.60 - 0.79 (medical consultation advised)
        - Critical: 0.80 - 1.0 (immediate medical attention)
    
    Args:
        score: Risk probability between 0.0 and 1.0
        
    Returns:
        Risk level category as string
    """
    if score >= 0.80:
        return 'Critical'
    elif score >= 0.60:
        return 'High'
    elif score >= 0.30:
        return 'Medium'
    else:
        return 'Low'


def get_recommendations(disease: str, risk_level: str, factors: List[str]) -> List[str]:
    """
    Generate personalized recommendations based on risk assessment.
    
    Args:
        disease: Disease type
        risk_level: Predicted risk level
        factors: Contributing risk factors
        
    Returns:
        List of actionable recommendations
    """
    recommendations = []
    
    # General recommendations based on risk level
    if risk_level in ['High', 'Critical']:
        recommendations.append("Schedule consultation with healthcare provider within 2 weeks")
    if risk_level == 'Critical':
        recommendations.append("Seek immediate medical evaluation")
    
    # Disease-specific recommendations
    if disease == 'diabetes':
        if risk_level in ['Medium', 'High', 'Critical']:
            recommendations.extend([
                "Monitor fasting blood glucose regularly",
                "Limit refined carbohydrate and sugar intake",
                "Aim for 150 minutes of moderate exercise weekly"
            ])
        if 'hba1c' in str(factors).lower() or 'glucose' in str(factors).lower():
            recommendations.append("Request HbA1c test to confirm glycemic status")
            
    elif disease == 'heart_disease':
        if risk_level in ['Medium', 'High', 'Critical']:
            recommendations.extend([
                "Follow heart-healthy diet (Mediterranean or DASH)",
                "Regular cardiovascular exercise (30 min/day)",
                "Monitor blood pressure and cholesterol"
            ])
        if 'cholesterol' in str(factors).lower() or 'ldl' in str(factors).lower():
            recommendations.append("Request lipid panel to assess cholesterol levels")
            
    elif disease == 'hypertension':
        if risk_level in ['Medium', 'High', 'Critical']:
            recommendations.extend([
                "Reduce sodium intake (< 2300mg/day)",
                "Increase potassium-rich foods",
                "Manage stress through relaxation techniques"
            ])
        if 'systolic' in str(factors).lower() or 'diastolic' in str(factors).lower():
            recommendations.append("Monitor blood pressure at home daily")
    
    return recommendations[:5]  # Limit to top 5 recommendations


# =============================================================================
# MAIN PREDICTOR CLASS
# =============================================================================

class HealthcareRiskPredictor:
    """
    Main inference class for healthcare risk prediction.
    
    This class integrates:
    1. NLP text preprocessing and entity extraction
    2. Feature engineering and transformation
    3. Multi-model ensemble predictions
    4. Risk scoring and recommendation generation
    
    ARCHITECTURE:
        ┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
        │ Medical Report  │ ──► │  NLP Pipeline    │ ──► │ Feature Vector  │
        │     (Text)      │     │  (Extraction)    │     │   (Numeric)     │
        └─────────────────┘     └──────────────────┘     └────────┬────────┘
                                                                  │
        ┌─────────────────┐     ┌──────────────────┐              │
        │ Risk Assessment │ ◄── │   ML Models      │ ◄────────────┘
        │    (Report)     │     │  (Prediction)    │
        └─────────────────┘     └──────────────────┘
    
    Example:
        >>> predictor = HealthcareRiskPredictor('/path/to/models')
        >>> report_text = "Patient glucose: 145 mg/dL, HbA1c: 7.2%..."
        >>> result = predictor.predict_from_text(report_text)
        >>> print(result.predictions['diabetes'].risk_level)
        'High'
    """
    
    # Default feature names expected by models
    DEFAULT_FEATURES = [
        'age', 'glucose', 'hba1c', 'cholesterol', 'ldl', 'hdl',
        'triglycerides', 'systolic_bp', 'diastolic_bp', 'bmi'
    ]
    
    def __init__(
        self,
        models_path: str,
        load_nlp: bool = True,
        default_age: int = 45
    ):
        """
        Initialize the healthcare risk predictor.
        
        Args:
            models_path: Path to directory containing saved models
            load_nlp: Whether to load NLP modules for text processing
            default_age: Default age to use when not specified (default: 45)
        """
        self.models_path = models_path
        self.default_age = default_age
        
        # Model storage
        self.models: Dict[str, Any] = {}
        self.scalers: Dict[str, Any] = {}
        self.feature_names: Dict[str, List[str]] = {}
        self.model_metadata: Dict[str, Any] = {}
        
        # NLP components (initialized if available)
        self.text_preprocessor = None
        self.value_extractor = None
        self.entity_extractor = None
        self.feature_engineer = None
        
        # Load models
        self._load_models()
        
        # Initialize NLP pipeline if requested and available
        if load_nlp and NLP_AVAILABLE:
            self._initialize_nlp()
    
    def _load_models(self) -> None:
        """
        Load all trained models and associated components from disk.
        
        Expected directory structure:
            models_path/
                diabetes_model.pkl
                diabetes_scaler.pkl
                heart_disease_model.pkl
                heart_disease_scaler.pkl
                hypertension_model.pkl
                hypertension_scaler.pkl
                models_metadata.json
        """
        logger.info(f"Loading models from: {self.models_path}")
        
        # Define model files to load
        diseases = ['diabetes', 'heart_disease', 'hypertension']
        
        for disease in diseases:
            model_file = os.path.join(self.models_path, f'{disease}_model.pkl')
            scaler_file = os.path.join(self.models_path, f'{disease}_scaler.pkl')
            
            # Load model
            if os.path.exists(model_file):
                try:
                    with open(model_file, 'rb') as f:
                        model_data = pickle.load(f)
                    
                    # Handle both old format (just model) and new format (dict with metadata)
                    if isinstance(model_data, dict) and 'model' in model_data:
                        self.models[disease] = model_data['model']
                        self.feature_names[disease] = model_data.get(
                            'feature_names', self.DEFAULT_FEATURES
                        )
                        self.model_metadata[disease] = {
                            'model_name': model_data.get('model_name', 'Unknown'),
                            'metrics': model_data.get('metrics', {}),
                            'timestamp': model_data.get('timestamp', '')
                        }
                    else:
                        # Old format - model object directly
                        self.models[disease] = model_data
                        self.feature_names[disease] = self.DEFAULT_FEATURES
                    
                    logger.info(f"Loaded {disease} model")
                    
                except Exception as e:
                    logger.error(f"Error loading {disease} model: {e}")
            else:
                logger.warning(f"Model file not found: {model_file}")
            
            # Load scaler
            if os.path.exists(scaler_file):
                try:
                    with open(scaler_file, 'rb') as f:
                        self.scalers[disease] = pickle.load(f)
                    logger.info(f"Loaded {disease} scaler")
                except Exception as e:
                    logger.warning(f"Error loading {disease} scaler: {e}")
        
        # Load metadata if available
        metadata_file = os.path.join(self.models_path, 'models_metadata.json')
        if os.path.exists(metadata_file):
            try:
                with open(metadata_file, 'r') as f:
                    self.model_metadata['global'] = json.load(f)
            except Exception as e:
                logger.warning(f"Error loading metadata: {e}")
        
        logger.info(f"Loaded {len(self.models)} models")
    
    def _initialize_nlp(self) -> None:
        """Initialize NLP components for text processing."""
        if not NLP_AVAILABLE:
            logger.warning("NLP modules not available")
            return
        
        try:
            # Text preprocessor for cleaning medical text
            self.text_preprocessor = MedicalTextPreprocessor(
                expand_abbreviations=True,
                normalize_units=True,
                correct_spelling=True
            )
            
            # Value extractor for extracting numeric values
            self.value_extractor = MedicalValueExtractor()
            
            # Entity extractor for NER
            self.entity_extractor = MedicalEntityExtractor(use_spacy=False)
            
            # Feature engineer for transforming extracted values
            feature_config = FeatureConfig(
                feature_names=self.DEFAULT_FEATURES,
                scaling_method=None,  # Scaling done by model scalers
                handle_missing='median',
                create_derived=True
            )
            self.feature_engineer = MedicalFeatureEngineer(config=feature_config)
            
            logger.info("NLP pipeline initialized successfully")
            
        except Exception as e:
            logger.error(f"Error initializing NLP: {e}")
            self.text_preprocessor = None
    
    def predict_from_features(
        self,
        features: Dict[str, float],
        diseases: Optional[List[str]] = None
    ) -> PredictionResult:
        """
        Make predictions from a dictionary of feature values.
        
        This is the core prediction method that takes pre-extracted features
        and generates risk predictions for specified diseases.
        
        Args:
            features: Dictionary mapping feature names to numeric values
                      e.g., {'glucose': 145, 'hba1c': 7.2, 'cholesterol': 220}
            diseases: List of diseases to predict (default: all available)
        
        Returns:
            PredictionResult object containing all predictions
            
        Example:
            >>> features = {
            ...     'glucose': 145, 'hba1c': 7.2, 'cholesterol': 220,
            ...     'ldl': 140, 'hdl': 45, 'systolic_bp': 138, 'bmi': 28
            ... }
            >>> result = predictor.predict_from_features(features)
            >>> print(result.predictions['diabetes'].risk_level)
        """
        if diseases is None:
            diseases = list(self.models.keys())
        
        predictions = {}
        
        for disease in diseases:
            if disease not in self.models:
                logger.warning(f"No model available for {disease}")
                continue
            
            try:
                # Get feature names for this model
                feature_names = self.feature_names.get(disease, self.DEFAULT_FEATURES)
                
                # Build feature vector in correct order
                feature_vector = []
                for name in feature_names:
                    # Use provided value or default
                    if name in features:
                        feature_vector.append(float(features[name]))
                    elif name == 'age':
                        feature_vector.append(float(self.default_age))
                    else:
                        # Use median from typical medical values
                        default_values = {
                            'glucose': 100, 'hba1c': 5.5, 'cholesterol': 200,
                            'ldl': 100, 'hdl': 50, 'triglycerides': 150,
                            'systolic_bp': 120, 'diastolic_bp': 80, 'bmi': 25
                        }
                        feature_vector.append(default_values.get(name, 0))
                
                # Convert to numpy array
                X = np.array([feature_vector])
                
                # Apply scaler if available
                if disease in self.scalers:
                    try:
                        X = self.scalers[disease].transform(X)
                    except Exception as e:
                        logger.warning(f"Scaler error for {disease}: {e}")
                
                # Get prediction
                model = self.models[disease]
                
                if hasattr(model, 'predict_proba'):
                    proba = model.predict_proba(X)[0]
                    risk_score = float(proba[1])  # Probability of positive class
                else:
                    risk_score = float(model.predict(X)[0])
                
                # Determine risk level
                risk_level = get_risk_level(risk_score)
                
                # Identify contributing factors
                factors = self._identify_contributing_factors(features, disease)
                
                # Generate recommendations
                recommendations = get_recommendations(disease, risk_level, factors)
                
                # Calculate confidence based on model metadata
                confidence = self._calculate_confidence(disease)
                
                # Create prediction object
                predictions[disease] = RiskPrediction(
                    disease=disease,
                    risk_score=risk_score,
                    risk_level=risk_level,
                    confidence=confidence,
                    contributing_factors=factors,
                    recommendations=recommendations
                )
                
            except Exception as e:
                logger.error(f"Prediction error for {disease}: {e}")
                predictions[disease] = RiskPrediction(
                    disease=disease,
                    risk_score=0.5,
                    risk_level='Unknown',
                    confidence=0.0,
                    contributing_factors=[],
                    recommendations=['Unable to generate prediction. Please consult a healthcare provider.']
                )
        
        # Calculate overall health score
        overall_score = self._calculate_overall_health_score(predictions)
        
        return PredictionResult(
            predictions=predictions,
            extracted_values=features,
            feature_vector=dict(zip(self.DEFAULT_FEATURES[:len(feature_vector)], feature_vector)) if 'feature_vector' in dir() else {},
            overall_health_score=overall_score,
            metadata={
                'model_count': len(predictions),
                'nlp_available': NLP_AVAILABLE
            }
        )
    
    def predict_from_text(self, report_text: str) -> PredictionResult:
        """
        Make predictions from raw medical report text.
        
        This method uses the full NLP pipeline to:
        1. Preprocess and clean the text
        2. Extract medical entities and values
        3. Transform to feature vector
        4. Generate predictions
        
        Args:
            report_text: Raw medical report text
        
        Returns:
            PredictionResult with predictions and extracted data
            
        Example:
            >>> text = '''
            ... Blood Test Results:
            ... Fasting Glucose: 145 mg/dL
            ... HbA1c: 7.2%
            ... Total Cholesterol: 220 mg/dL
            ... '''
            >>> result = predictor.predict_from_text(text)
        """
        if not NLP_AVAILABLE or self.value_extractor is None:
            logger.error("NLP pipeline not available for text processing")
            return PredictionResult(
                predictions={},
                metadata={'error': 'NLP pipeline not available'}
            )
        
        try:
            # Step 1: Preprocess text
            if self.text_preprocessor:
                clean_text = self.text_preprocessor.preprocess(report_text)
            else:
                clean_text = report_text
            
            # Step 2: Extract medical values
            extracted_values = self.value_extractor.extract_all_values(clean_text)
            
            # Step 3: Extract additional entities
            if self.entity_extractor:
                entities = self.entity_extractor.extract_all(clean_text)
                structured_data = self.entity_extractor.to_structured_data(entities)
                # Merge with extracted values
                for key, value in structured_data.get('test_values', {}).items():
                    if key not in extracted_values:
                        extracted_values[key] = value
            
            # Step 4: Transform to features
            if self.feature_engineer:
                features = self.feature_engineer.transform_to_features(extracted_values)
            else:
                # Basic transformation
                features = {}
                for key, data in extracted_values.items():
                    if isinstance(data, dict) and 'value' in data:
                        features[key] = data['value']
                    elif isinstance(data, (int, float)):
                        features[key] = data
            
            # Step 5: Make predictions
            result = self.predict_from_features(features)
            
            # Add extraction metadata
            result.extracted_values = extracted_values
            result.metadata['text_length'] = len(report_text)
            result.metadata['values_extracted'] = len(extracted_values)
            
            return result
            
        except Exception as e:
            logger.error(f"Error processing text: {e}")
            return PredictionResult(
                predictions={},
                metadata={'error': str(e)}
            )
    
    def predict_batch(
        self,
        batch_data: List[Dict[str, float]]
    ) -> List[PredictionResult]:
        """
        Process multiple samples in batch.
        
        Args:
            batch_data: List of feature dictionaries
        
        Returns:
            List of PredictionResult objects
        """
        results = []
        for features in batch_data:
            result = self.predict_from_features(features)
            results.append(result)
        return results
    
    def _identify_contributing_factors(
        self,
        features: Dict[str, float],
        disease: str
    ) -> List[str]:
        """
        Identify which features are contributing to elevated risk.
        
        Uses medical reference ranges to identify abnormal values.
        """
        factors = []
        
        # Define thresholds for each disease
        thresholds = {
            'diabetes': {
                'glucose': (126, 'high', 'Elevated fasting glucose'),
                'hba1c': (6.5, 'high', 'Elevated HbA1c'),
                'bmi': (30, 'high', 'Obesity (BMI ≥30)')
            },
            'heart_disease': {
                'cholesterol': (240, 'high', 'High total cholesterol'),
                'ldl': (160, 'high', 'High LDL cholesterol'),
                'hdl': (40, 'low', 'Low HDL cholesterol'),
                'triglycerides': (200, 'high', 'High triglycerides')
            },
            'hypertension': {
                'systolic_bp': (140, 'high', 'Elevated systolic BP'),
                'diastolic_bp': (90, 'high', 'Elevated diastolic BP'),
                'bmi': (30, 'high', 'Obesity increases BP risk')
            }
        }
        
        disease_thresholds = thresholds.get(disease, {})
        
        for feature, (threshold, direction, message) in disease_thresholds.items():
            if feature in features:
                value = features[feature]
                if direction == 'high' and value >= threshold:
                    factors.append(message)
                elif direction == 'low' and value <= threshold:
                    factors.append(message)
        
        return factors
    
    def _calculate_confidence(self, disease: str) -> float:
        """
        Calculate prediction confidence based on model metrics.
        """
        if disease in self.model_metadata:
            metrics = self.model_metadata[disease].get('metrics', {})
            # Use ROC-AUC as confidence indicator
            return metrics.get('roc_auc', 0.75)
        return 0.75  # Default confidence
    
    def _calculate_overall_health_score(
        self,
        predictions: Dict[str, RiskPrediction]
    ) -> float:
        """
        Calculate overall health score from individual predictions.
        
        Score ranges from 0 (poor) to 100 (excellent).
        """
        if not predictions:
            return 50.0
        
        # Convert risk scores to health scores (inverse)
        health_scores = []
        for pred in predictions.values():
            # Low risk = high health score
            health_score = (1 - pred.risk_score) * 100
            health_scores.append(health_score)
        
        # Average with weights (lower scores have more impact)
        return float(np.mean(health_scores))
    
    def get_model_info(self) -> Dict[str, Any]:
        """
        Get information about loaded models.
        
        Returns:
            Dictionary with model information
        """
        info = {
            'loaded_models': list(self.models.keys()),
            'models_path': self.models_path,
            'nlp_available': NLP_AVAILABLE,
            'feature_names': self.feature_names,
            'metadata': self.model_metadata
        }
        return info


# =============================================================================
# BACKWARD COMPATIBILITY: ORIGINAL ModelPredictor CLASS
# =============================================================================

class ModelPredictor:
    """
    Legacy predictor class for backward compatibility.
    
    This class maintains the original interface for existing code that
    depends on the old API. New code should use HealthcareRiskPredictor.
    
    .. deprecated::
        Use HealthcareRiskPredictor instead for new implementations.
    """
    
    def __init__(self, models_path: str):
        """
        Initialize predictor with models path.
        
        Args:
            models_path: Path to saved models directory
        """
        self.models_path = models_path
        self.models = {}
        self.scalers = {}
        self._load_models()
    
    def _load_models(self):
        """Load trained models from disk."""
        model_files = {
            'diabetes': 'diabetes_model.pkl',
            'heart_disease': 'heart_disease_model.pkl',
            'hypertension': 'hypertension_model.pkl'
        }
        
        for disease, filename in model_files.items():
            filepath = os.path.join(self.models_path, filename)
            scaler_path = os.path.join(self.models_path, f'{disease}_scaler.pkl')
            
            if os.path.exists(filepath):
                try:
                    with open(filepath, 'rb') as f:
                        model_data = pickle.load(f)
                    
                    # Handle both formats
                    if isinstance(model_data, dict) and 'model' in model_data:
                        self.models[disease] = model_data['model']
                    else:
                        self.models[disease] = model_data
                        
                except Exception as e:
                    print(f"Warning: Could not load {disease} model: {str(e)}")
            
            if os.path.exists(scaler_path):
                try:
                    with open(scaler_path, 'rb') as f:
                        self.scalers[disease] = pickle.load(f)
                except Exception as e:
                    print(f"Warning: Could not load {disease} scaler: {str(e)}")
    
    def predict(self, disease: str, features: list) -> Tuple[float, str]:
        """
        Make prediction for a disease (legacy interface).
        
        Args:
            disease: Disease name
            features: List of feature values
            
        Returns:
            (risk_score, risk_level) tuple
        """
        if disease not in self.models:
            return 0.5, 'Unknown'
        
        try:
            model = self.models[disease]
            features_array = np.array([features])
            
            # Scale features if scaler available
            if disease in self.scalers:
                features_array = self.scalers[disease].transform(features_array)
            
            # Get probability prediction
            if hasattr(model, 'predict_proba'):
                proba = model.predict_proba(features_array)[0]
                risk_score = proba[1]
            else:
                risk_score = float(model.predict(features_array)[0])
            
            # Determine risk level
            risk_level = get_risk_level(risk_score)
            
            return risk_score, risk_level
        
        except Exception as e:
            print(f"Prediction error for {disease}: {str(e)}")
            return 0.5, 'Unknown'
    
    def save_model(self, disease: str, model_object):
        """
        Save a trained model.
        
        Args:
            disease: Disease name
            model_object: Trained model object
        """
        os.makedirs(self.models_path, exist_ok=True)
        filepath = os.path.join(self.models_path, f'{disease}_model.pkl')
        
        try:
            with open(filepath, 'wb') as f:
                pickle.dump(model_object, f)
            print(f"Model saved: {filepath}")
        except Exception as e:
            print(f"Error saving model: {str(e)}")


# =============================================================================
# CONVENIENCE FUNCTIONS
# =============================================================================

def create_predictor(models_path: str = None) -> HealthcareRiskPredictor:
    """
    Factory function to create a predictor with default settings.
    
    Args:
        models_path: Path to models (default: ../models relative to this file)
    
    Returns:
        Configured HealthcareRiskPredictor instance
    """
    if models_path is None:
        models_path = os.path.join(os.path.dirname(__file__), '..', 'models')
    
    return HealthcareRiskPredictor(
        models_path=models_path,
        load_nlp=True,
        default_age=45
    )


def quick_predict(
    features: Dict[str, float],
    models_path: str = None
) -> Dict[str, Any]:
    """
    Quick one-off prediction without maintaining predictor instance.
    
    Args:
        features: Feature dictionary
        models_path: Path to models
    
    Returns:
        Prediction results as dictionary
    """
    predictor = create_predictor(models_path)
    result = predictor.predict_from_features(features)
    return result.to_dict()


# =============================================================================
# MAIN EXECUTION (for testing)
# =============================================================================

if __name__ == "__main__":
    # Example usage demonstration
    print("=" * 60)
    print("EarlyCare Healthcare Risk Predictor - Demo")
    print("=" * 60)
    
    # Create predictor
    models_path = os.path.join(os.path.dirname(__file__), '..', 'models')
    predictor = HealthcareRiskPredictor(models_path, load_nlp=True)
    
    # Show model info
    print("\nModel Information:")
    info = predictor.get_model_info()
    print(f"  Loaded models: {info['loaded_models']}")
    print(f"  NLP available: {info['nlp_available']}")
    
    # Example feature prediction
    print("\n" + "-" * 60)
    print("Feature-based Prediction Example:")
    print("-" * 60)
    
    sample_features = {
        'age': 55,
        'glucose': 145,
        'hba1c': 7.2,
        'cholesterol': 248,
        'ldl': 168,
        'hdl': 38,
        'triglycerides': 210,
        'systolic_bp': 148,
        'diastolic_bp': 94,
        'bmi': 31.2
    }
    
    result = predictor.predict_from_features(sample_features)
    
    print(f"\nOverall Health Score: {result.overall_health_score:.1f}/100")
    
    for disease, pred in result.predictions.items():
        print(f"\n{disease.replace('_', ' ').title()}:")
        print(f"  Risk Score: {pred.risk_score:.2%}")
        print(f"  Risk Level: {pred.risk_level}")
        if pred.contributing_factors:
            print(f"  Contributing Factors:")
            for factor in pred.contributing_factors:
                print(f"    - {factor}")
    
    print("\n" + "=" * 60)
    print("Demo Complete")
    print("=" * 60)
