"""
Risk Predictor - Predict disease risk using ML models
"""
import pickle
import numpy as np
from typing import Dict, Any, Tuple, Optional, Union
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler


def _get_param_value(parameters: Dict[str, Any], key: str, default: float = 0) -> float:
    """
    Safely extract a parameter value from various formats.
    
    Handles:
    - Nested dict: {'glucose': {'value': 102, 'unit': 'mg/dL'}}
    - Flat value: {'glucose': 102}
    - None or missing values
    
    Args:
        parameters: Dictionary of parameters
        key: Parameter key to extract
        default: Default value if not found
        
    Returns:
        Float value of the parameter
    """
    if key not in parameters:
        return default
    
    value = parameters[key]
    
    # Handle None
    if value is None:
        return default
    
    # Handle nested dict with 'value' key
    if isinstance(value, dict):
        extracted = value.get('value')
        if extracted is None:
            return default
        try:
            return float(extracted)
        except (ValueError, TypeError):
            return default
    
    # Handle direct numeric value
    try:
        return float(value)
    except (ValueError, TypeError):
        return default


class RiskPredictor:
    """Predict disease risk from medical parameters"""
    
    def __init__(self):
        """Initialize risk predictor"""
        self.models = {}
        self.scalers = {}
        self.feature_importance = {}
        self._init_models()
    
    def _init_models(self):
        """Initialize ML models for different diseases"""
        # These are placeholder models - in production, load trained models
        self.diseases = ['diabetes', 'heart_disease', 'hypertension', 'cholesterol']
        
        # Initialize scalers for each disease
        for disease in self.diseases:
            self.scalers[disease] = StandardScaler()
    
    def predict_diabetes_risk(self, parameters: Dict[str, Any]) -> Tuple[float, str, Dict[str, Any]]:
        """
        Predict diabetes risk based on parameters.
        
        Risk factors: glucose (fasting/random), HbA1c, postprandial glucose
        
        Args:
            parameters: Dictionary of medical parameters
            
        Returns:
            Tuple of (risk_score, risk_level, details)
        """
        # Extract values using safe getter (handles both flat and nested formats)
        # Try multiple possible keys for glucose
        glucose = _get_param_value(parameters, 'glucose')
        if glucose == 0:
            glucose = _get_param_value(parameters, 'fasting_glucose')
        if glucose == 0:
            glucose = _get_param_value(parameters, 'random_glucose')
        
        hba1c = _get_param_value(parameters, 'hba1c')
        postprandial = _get_param_value(parameters, 'postprandial_glucose')
        if postprandial == 0:
            postprandial = _get_param_value(parameters, 'ppbs')
        
        fasting_insulin = _get_param_value(parameters, 'insulin')
        if fasting_insulin == 0:
            fasting_insulin = _get_param_value(parameters, 'fasting_insulin')
        
        risk_score = 0
        risk_factors = []
        
        # Glucose-based risk (Fasting glucose criteria)
        if glucose >= 126:
            risk_score += 0.35
            risk_factors.append(f'High fasting glucose ({glucose} mg/dL) - diabetic range')
        elif glucose >= 100:
            risk_score += 0.2
            risk_factors.append(f'Elevated fasting glucose ({glucose} mg/dL) - prediabetic range')
        elif glucose > 0:
            risk_factors.append(f'Normal fasting glucose ({glucose} mg/dL)')
        
        # HbA1c-based risk
        if hba1c >= 6.5:
            risk_score += 0.35
            risk_factors.append(f'High HbA1c ({hba1c}%) - diabetic range')
        elif hba1c >= 5.7:
            risk_score += 0.2
            risk_factors.append(f'Elevated HbA1c ({hba1c}%) - prediabetic range')
        elif hba1c > 0:
            risk_factors.append(f'Normal HbA1c ({hba1c}%)')
        
        # Postprandial glucose risk
        if postprandial >= 200:
            risk_score += 0.2
            risk_factors.append(f'High postprandial glucose ({postprandial} mg/dL)')
        elif postprandial >= 140:
            risk_score += 0.1
            risk_factors.append(f'Elevated postprandial glucose ({postprandial} mg/dL)')
        elif postprandial > 0:
            risk_factors.append(f'Normal postprandial glucose ({postprandial} mg/dL)')
        
        # Fasting insulin (insulin resistance indicator)
        if fasting_insulin > 25:
            risk_score += 0.1
            risk_factors.append(f'High fasting insulin ({fasting_insulin} µIU/mL) - insulin resistance')
        
        # Normalize score
        risk_score = min(risk_score, 1.0)
        
        # Determine risk level
        if risk_score >= 0.6:
            risk_level = 'High'
        elif risk_score >= 0.3:
            risk_level = 'Medium'
        else:
            risk_level = 'Low'
        
        details = {
            'extracted_values': {
                'glucose': glucose,
                'hba1c': hba1c,
                'postprandial_glucose': postprandial,
                'fasting_insulin': fasting_insulin
            },
            'risk_factors': risk_factors
        }
        
        return risk_score, risk_level, details
    
    def predict_heart_disease_risk(self, parameters: Dict[str, Any]) -> Tuple[float, str, Dict[str, Any]]:
        """
        Predict heart disease risk.
        
        Risk factors: cholesterol, LDL, HDL, triglycerides, troponin, hs-CRP
        """
        # Extract values
        cholesterol = _get_param_value(parameters, 'cholesterol')
        if cholesterol == 0:
            cholesterol = _get_param_value(parameters, 'total_cholesterol')
        
        ldl = _get_param_value(parameters, 'ldl')
        if ldl == 0:
            ldl = _get_param_value(parameters, 'ldl_cholesterol')
        
        hdl = _get_param_value(parameters, 'hdl')
        if hdl == 0:
            hdl = _get_param_value(parameters, 'hdl_cholesterol')
        
        triglycerides = _get_param_value(parameters, 'triglycerides')
        
        systolic_bp = _get_param_value(parameters, 'blood_pressure_systolic')
        if systolic_bp == 0:
            systolic_bp = _get_param_value(parameters, 'systolic_bp')
        
        troponin = _get_param_value(parameters, 'troponin')
        hs_crp = _get_param_value(parameters, 'hs_crp')
        
        risk_score = 0
        risk_factors = []
        
        # Cholesterol-based risk
        if cholesterol >= 240:
            risk_score += 0.25
            risk_factors.append(f'High total cholesterol ({cholesterol} mg/dL)')
        elif cholesterol >= 200:
            risk_score += 0.15
            risk_factors.append(f'Borderline cholesterol ({cholesterol} mg/dL)')
        elif cholesterol > 0:
            risk_factors.append(f'Normal total cholesterol ({cholesterol} mg/dL)')
        
        # LDL-based risk
        if ldl >= 160:
            risk_score += 0.25
            risk_factors.append(f'High LDL ({ldl} mg/dL)')
        elif ldl >= 130:
            risk_score += 0.15
            risk_factors.append(f'Borderline LDL ({ldl} mg/dL)')
        elif ldl > 0:
            risk_factors.append(f'Normal LDL ({ldl} mg/dL)')
        
        # HDL risk (low is bad)
        if 0 < hdl < 40:
            risk_score += 0.2
            risk_factors.append(f'Low HDL ({hdl} mg/dL) - increased risk')
        elif hdl >= 60:
            risk_score -= 0.1  # Protective factor
            risk_factors.append(f'Good HDL ({hdl} mg/dL) - protective')
        elif hdl > 0:
            risk_factors.append(f'Normal HDL ({hdl} mg/dL)')
        
        # Triglycerides
        if triglycerides >= 200:
            risk_score += 0.15
            risk_factors.append(f'High triglycerides ({triglycerides} mg/dL)')
        elif triglycerides >= 150:
            risk_score += 0.1
            risk_factors.append(f'Borderline triglycerides ({triglycerides} mg/dL)')
        elif triglycerides > 0:
            risk_factors.append(f'Normal triglycerides ({triglycerides} mg/dL)')
        
        # Blood pressure-based risk
        if systolic_bp >= 140:
            risk_score += 0.2
            risk_factors.append(f'High blood pressure ({systolic_bp} mmHg)')
        elif systolic_bp >= 130:
            risk_score += 0.1
            risk_factors.append(f'Elevated blood pressure ({systolic_bp} mmHg)')
        
        # Cardiac markers
        if troponin > 0.04:
            risk_score += 0.3
            risk_factors.append(f'Elevated troponin ({troponin} ng/mL) - cardiac damage indicator')
        
        if hs_crp > 3:
            risk_score += 0.15
            risk_factors.append(f'High hs-CRP ({hs_crp} mg/L) - inflammation')
        elif hs_crp > 1:
            risk_score += 0.05
            risk_factors.append(f'Moderate hs-CRP ({hs_crp} mg/L)')
        
        # Normalize score
        risk_score = max(0, min(risk_score, 1.0))
        
        # Determine risk level
        if risk_score >= 0.6:
            risk_level = 'High'
        elif risk_score >= 0.3:
            risk_level = 'Medium'
        else:
            risk_level = 'Low'
        
        details = {
            'extracted_values': {
                'cholesterol': cholesterol,
                'ldl': ldl,
                'hdl': hdl,
                'triglycerides': triglycerides,
                'systolic_bp': systolic_bp,
                'troponin': troponin,
                'hs_crp': hs_crp
            },
            'risk_factors': risk_factors
        }
        
        return risk_score, risk_level, details
    
    def predict_hypertension_risk(self, parameters: Dict[str, Any]) -> Tuple[float, str, Dict[str, Any]]:
        """
        Predict hypertension risk.
        
        Risk factors: systolic BP, diastolic BP, sodium, potassium, creatinine
        """
        # Extract values
        systolic = _get_param_value(parameters, 'blood_pressure_systolic')
        if systolic == 0:
            systolic = _get_param_value(parameters, 'systolic_bp')
        
        diastolic = _get_param_value(parameters, 'blood_pressure_diastolic')
        if diastolic == 0:
            diastolic = _get_param_value(parameters, 'diastolic_bp')
        
        sodium = _get_param_value(parameters, 'sodium')
        if sodium == 0:
            sodium = _get_param_value(parameters, 'serum_sodium')
        
        potassium = _get_param_value(parameters, 'potassium')
        if potassium == 0:
            potassium = _get_param_value(parameters, 'serum_potassium')
        
        creatinine = _get_param_value(parameters, 'creatinine')
        if creatinine == 0:
            creatinine = _get_param_value(parameters, 'serum_creatinine')
        
        pulse = _get_param_value(parameters, 'pulse_rate')
        
        risk_score = 0
        risk_factors = []
        
        # Systolic BP risk (based on ACC/AHA guidelines)
        if systolic >= 180:
            risk_score += 0.5
            risk_factors.append(f'Hypertensive crisis - systolic ({systolic} mmHg)')
        elif systolic >= 140:
            risk_score += 0.35
            risk_factors.append(f'Stage 2 hypertension - systolic ({systolic} mmHg)')
        elif systolic >= 130:
            risk_score += 0.2
            risk_factors.append(f'Stage 1 hypertension - systolic ({systolic} mmHg)')
        elif systolic >= 120:
            risk_score += 0.1
            risk_factors.append(f'Elevated blood pressure - systolic ({systolic} mmHg)')
        elif systolic > 0:
            risk_factors.append(f'Normal systolic BP ({systolic} mmHg)')
        
        # Diastolic BP risk
        if diastolic >= 120:
            risk_score += 0.5
            risk_factors.append(f'Hypertensive crisis - diastolic ({diastolic} mmHg)')
        elif diastolic >= 90:
            risk_score += 0.35
            risk_factors.append(f'Stage 2 hypertension - diastolic ({diastolic} mmHg)')
        elif diastolic >= 80:
            risk_score += 0.2
            risk_factors.append(f'Stage 1 hypertension - diastolic ({diastolic} mmHg)')
        elif diastolic > 0:
            risk_factors.append(f'Normal diastolic BP ({diastolic} mmHg)')
        
        # Electrolyte imbalance
        if sodium > 145:
            risk_score += 0.1
            risk_factors.append(f'High sodium ({sodium} mEq/L)')
        elif sodium > 0 and sodium < 136:
            risk_factors.append(f'Low sodium ({sodium} mEq/L)')
        
        if potassium > 0 and potassium < 3.5:
            risk_score += 0.1
            risk_factors.append(f'Low potassium ({potassium} mEq/L)')
        elif potassium > 5.0:
            risk_factors.append(f'High potassium ({potassium} mEq/L)')
        
        # Kidney function
        if creatinine > 1.5:
            risk_score += 0.1
            risk_factors.append(f'Elevated creatinine ({creatinine} mg/dL) - kidney stress')
        
        # Normalize score (average systolic and diastolic contributions)
        risk_score = min(risk_score, 1.0)
        
        # Determine risk level
        if risk_score >= 0.6:
            risk_level = 'High'
        elif risk_score >= 0.3:
            risk_level = 'Medium'
        else:
            risk_level = 'Low'
        
        details = {
            'extracted_values': {
                'systolic_bp': systolic,
                'diastolic_bp': diastolic,
                'sodium': sodium,
                'potassium': potassium,
                'creatinine': creatinine,
                'pulse_rate': pulse
            },
            'risk_factors': risk_factors
        }
        
        return risk_score, risk_level, details
    
    def predict_cholesterol_risk(self, parameters: Dict[str, Any]) -> Tuple[float, str, Dict[str, Any]]:
        """
        Predict high cholesterol/dyslipidemia risk.
        
        Risk factors: total cholesterol, LDL, HDL, triglycerides, ratios
        """
        # Extract values
        total_chol = _get_param_value(parameters, 'cholesterol')
        if total_chol == 0:
            total_chol = _get_param_value(parameters, 'total_cholesterol')
        
        ldl = _get_param_value(parameters, 'ldl')
        if ldl == 0:
            ldl = _get_param_value(parameters, 'ldl_cholesterol')
        
        hdl = _get_param_value(parameters, 'hdl')
        if hdl == 0:
            hdl = _get_param_value(parameters, 'hdl_cholesterol')
        
        triglycerides = _get_param_value(parameters, 'triglycerides')
        vldl = _get_param_value(parameters, 'vldl')
        
        risk_score = 0
        risk_factors = []
        
        # Total cholesterol risk
        if total_chol >= 240:
            risk_score += 0.3
            risk_factors.append(f'High total cholesterol ({total_chol} mg/dL)')
        elif total_chol >= 200:
            risk_score += 0.15
            risk_factors.append(f'Borderline total cholesterol ({total_chol} mg/dL)')
        elif total_chol > 0:
            risk_factors.append(f'Desirable total cholesterol ({total_chol} mg/dL)')
        
        # LDL risk (higher is worse)
        if ldl >= 190:
            risk_score += 0.35
            risk_factors.append(f'Very high LDL ({ldl} mg/dL)')
        elif ldl >= 160:
            risk_score += 0.25
            risk_factors.append(f'High LDL ({ldl} mg/dL)')
        elif ldl >= 130:
            risk_score += 0.15
            risk_factors.append(f'Borderline high LDL ({ldl} mg/dL)')
        elif ldl >= 100:
            risk_score += 0.05
            risk_factors.append(f'Near optimal LDL ({ldl} mg/dL)')
        elif ldl > 0:
            risk_factors.append(f'Optimal LDL ({ldl} mg/dL)')
        
        # HDL risk (lower is worse)
        if 0 < hdl < 40:
            risk_score += 0.25
            risk_factors.append(f'Low HDL ({hdl} mg/dL) - major risk factor')
        elif hdl < 50:
            risk_score += 0.1
            risk_factors.append(f'Borderline low HDL ({hdl} mg/dL)')
        elif hdl >= 60:
            risk_score -= 0.1  # Protective
            risk_factors.append(f'High HDL ({hdl} mg/dL) - protective')
        elif hdl > 0:
            risk_factors.append(f'Normal HDL ({hdl} mg/dL)')
        
        # Triglycerides risk
        if triglycerides >= 500:
            risk_score += 0.3
            risk_factors.append(f'Very high triglycerides ({triglycerides} mg/dL)')
        elif triglycerides >= 200:
            risk_score += 0.2
            risk_factors.append(f'High triglycerides ({triglycerides} mg/dL)')
        elif triglycerides >= 150:
            risk_score += 0.1
            risk_factors.append(f'Borderline triglycerides ({triglycerides} mg/dL)')
        elif triglycerides > 0:
            risk_factors.append(f'Normal triglycerides ({triglycerides} mg/dL)')
        
        # VLDL
        if vldl > 30:
            risk_score += 0.1
            risk_factors.append(f'Elevated VLDL ({vldl} mg/dL)')
        
        # Calculate cholesterol/HDL ratio if both available
        if total_chol > 0 and hdl > 0:
            ratio = total_chol / hdl
            if ratio > 5:
                risk_score += 0.1
                risk_factors.append(f'High TC/HDL ratio ({ratio:.1f})')
        
        # Normalize
        risk_score = max(0, min(risk_score, 1.0))
        
        # Determine risk level
        if risk_score >= 0.6:
            risk_level = 'High'
        elif risk_score >= 0.3:
            risk_level = 'Medium'
        else:
            risk_level = 'Low'
        
        details = {
            'extracted_values': {
                'total_cholesterol': total_chol,
                'ldl': ldl,
                'hdl': hdl,
                'triglycerides': triglycerides,
                'vldl': vldl
            },
            'risk_factors': risk_factors
        }
        
        return risk_score, risk_level, details
    
    def predict_all_risks(self, parameters: Dict[str, Any], selected_disease: str = None) -> Dict[str, Dict[str, Any]]:
        """
        Predict disease risks.
        
        Args:
            parameters: Dictionary of medical parameters
            selected_disease: If provided, only predict for this disease. 
                            Options: 'diabetes', 'heart_disease', 'hypertension', 'cholesterol'
        
        Returns dictionary with risk scores, levels, and detailed analysis for each disease.
        """
        results = {}
        
        # Map disease names to normalized keys
        disease_map = {
            'diabetes': 'diabetes',
            'heart disease': 'heart_disease',
            'heart_disease': 'heart_disease',
            'hypertension': 'hypertension',
            'cholesterol': 'cholesterol'
        }
        
        # Normalize the selected disease name
        if selected_disease:
            selected_key = disease_map.get(selected_disease.lower(), selected_disease.lower().replace(' ', '_'))
        else:
            selected_key = None
        
        # Diabetes
        if not selected_key or selected_key == 'diabetes':
            diabetes_score, diabetes_level, diabetes_details = self.predict_diabetes_risk(parameters)
            results['diabetes'] = {
                'score': round(diabetes_score, 3),
                'level': diabetes_level,
                'primary_factors': ['glucose', 'hba1c', 'postprandial_glucose'],
                'details': diabetes_details
            }
        
        # Heart Disease
        if not selected_key or selected_key == 'heart_disease':
            heart_score, heart_level, heart_details = self.predict_heart_disease_risk(parameters)
            results['heart_disease'] = {
                'score': round(heart_score, 3),
                'level': heart_level,
                'primary_factors': ['cholesterol', 'ldl', 'hdl', 'triglycerides', 'blood_pressure'],
                'details': heart_details
            }
        
        # Hypertension
        if not selected_key or selected_key == 'hypertension':
            hypertension_score, hypertension_level, hypertension_details = self.predict_hypertension_risk(parameters)
            results['hypertension'] = {
                'score': round(hypertension_score, 3),
                'level': hypertension_level,
                'primary_factors': ['blood_pressure_systolic', 'blood_pressure_diastolic'],
                'details': hypertension_details
            }
        
        # Cholesterol
        if not selected_key or selected_key == 'cholesterol':
            cholesterol_score, cholesterol_level, cholesterol_details = self.predict_cholesterol_risk(parameters)
            results['cholesterol'] = {
                'score': round(cholesterol_score, 3),
                'level': cholesterol_level,
                'primary_factors': ['cholesterol', 'ldl', 'hdl', 'triglycerides'],
                'details': cholesterol_details
            }
        
        return results
