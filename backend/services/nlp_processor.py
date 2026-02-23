"""
=============================================================================
EarlyCare - NLP Processor Service
=============================================================================
Extract medical parameters from text using NLP techniques.

This module provides:
- Medical entity extraction from text and tables
- Multi-disease feature extraction
- Legacy single-parameter extraction (backward compatible)
- Support for various report formats

Author: EarlyCare ML Team
Version: 2.0.0
=============================================================================
"""

import re
import logging
from typing import Dict, Any, List, Tuple, Optional

# Import the new medical feature extractor
from .medical_feature_extractor import (
    MedicalFeatureExtractor,
    LegacyExtractor,
    extract_medical_features,
    get_supported_diseases,
    get_disease_features,
    ExtractionConfidence,
    DiseaseFeatureSet
)

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class NLPProcessor:
    """
    Enhanced NLP processor for medical parameter extraction.
    
    This class provides comprehensive medical entity extraction with
    support for multiple diseases and backward compatibility.
    
    Features:
    - Multi-disease feature extraction (diabetes, heart disease, etc.)
    - Pattern-based and table-based extraction
    - Unit normalization and conversion
    - Legacy API compatibility
    
    Example Usage:
        >>> processor = NLPProcessor()
        >>> result = processor.process_report_text(text, tables)
        >>> diabetes_features = result['disease_features']['diabetes']
        >>> legacy_params = result['parameters']
    """
    
    # Legacy test patterns (improved for better accuracy)
    TEST_PATTERNS = {
        # Glucose patterns - handles 'Glucose, Fasting' and 'Blood Sugar' formats
        'glucose': r'glucose\s*,?\s*fasting|(?:fasting\s+)?(?:blood\s+)?(?:sugar|glucose)(?:\s*\([^)]*\))?|rbs',
        # FBS patterns - dedicated extraction for Fasting Blood Sugar (including 'Glucose, Fasting' format)
        'fbs': r'\bfbs\b|\bfbg\b|fasting\s+blood\s+(?:sugar|glucose)(?:\s*\([^)]*\))?|fasting\s+plasma\s+glucose|\bfpg\b|glucose\s*,?\s*fasting',
        'postprandial_glucose': r'(?:post\s*(?:prandial|meal)?|pp|ppbs|pp2bs)\s*(?:blood\s+)?(?:sugar|glucose)',
        'hba1c': r'hba1c|hb\s*a1c|hemoglobin\s+a1c|glyc(?:os)?ylated\s+h(?:a)?emoglobin|glyco\s*hb|a1c(?!\s+receptor)',
        'cholesterol': r'(?:total\s+)?cholesterol(?!\s+(?:hdl|ldl|ratio))|serum\s+cholesterol|tc(?!\s*(?:scan|scanner))',
        'ldl': r'ldl(?:\s*[-]?\s*(?:cholesterol|c))?|low\s+density\s+lipoprotein',
        'hdl': r'hdl(?:\s*[-]?\s*(?:cholesterol|c))?|high\s+density\s+lipoprotein',
        'triglycerides': r'triglycerides?|tg(?!\s*(?:antibody|ab))|trg',
        'blood_pressure': r'blood\s+pressure|b\.?p\.?(?!\s*[a-z])|bp(?!\s*[a-z])',
        'systolic': r'systolic(?:\s+(?:blood\s+)?pressure)?|sbp',
        'diastolic': r'diastolic(?:\s+(?:blood\s+)?pressure)?|dbp',
        'creatinine': r'(?:serum\s+)?creatinine|s\.?\s*creatinine',
        'sodium': r'(?:serum\s+)?sodium|na\+?(?!\s+(?:factor|channel))',
        'potassium': r'(?:serum\s+)?potassium|k\+?(?!\s+(?:factor|channel))',
        'pulse_rate': r'pulse(?:\s+rate)?|heart\s+rate|hr(?!\s+(?:min|hour))',
        'fasting_insulin': r'(?:fasting\s+)?(?:serum\s+)?insulin',
    }
    
    # Units patterns - expanded for better coverage (ordered by specificity)
    UNIT_PATTERNS = {
        'mg/dL': r'mg\s*/?[\s]*dl\b',
        'mmol/L': r'mmol\s*/?[\s]*l\b',
        'mEq/L': r'meq\s*/?[\s]*l\b',
        'mmHg': r'mmhg\b|mm\s*hg\b',
        'µIU/mL': r'µiu\s*/?[\s]*ml\b|uiu\s*/?[\s]*ml\b',
        'ng/mL': r'ng\s*/?[\s]*ml\b',
        'U/L': r'u\s*/?[\s]*l\b|iu\s*/?[\s]*l\b',
        'mg/L': r'mg\s*/?[\s]*l\b(?!iter)',
        'bpm': r'bpm\b|beats\s+per\s+minute',
        '%': r'%',
        'percent': r'percent\b|pct\b',
    }
    
    def __init__(self, debug: bool = False):
        """
        Initialize NLP processor.
        
        Args:
            debug: Enable debug logging for extraction
        """
        self.extracted_parameters = {}
        self.debug = debug
        
        # Initialize the enhanced feature extractor
        self.feature_extractor = MedicalFeatureExtractor(debug=debug)
        self.legacy_extractor = LegacyExtractor()
    
    def extract_parameters(self, text: str) -> Dict[str, Any]:
        """
        Extract medical parameters from text (legacy format).
        
        This method is maintained for backward compatibility.
        
        Args:
            text: Raw text from PDF
            
        Returns:
            Dictionary of extracted parameters in legacy format
        """
        parameters = {}
        
        # Handle None or empty text
        if not text or not isinstance(text, str):
            return parameters
        
        # Convert text to lowercase for matching
        text_lower = text.lower()
        
        # Extract each parameter
        for param_name, pattern in self.TEST_PATTERNS.items():
            try:
                # More flexible regex: pattern followed by optional parenthetical content,
                # whitespace/colon/dash, then number
                # Handles formats like: 'Glucose: 120', 'Glucose  120', 'Hba1c (Glycosylated Hemoglobin) 6.40'
                # (?:\s*\([^)]*\))? handles optional (parenthetical content)
                # (?:\s*[:=\-]?)? handles optional separator, then capture number
                # Added negative lookahead to avoid matching ranges like "70-100"
                flexible_pattern = f'({pattern})(?:\\s*\\([^)]*\\))?(?:\\s*[:=\\-]?\\s*)([0-9]+\\.?[0-9]*)(?!\\s*[-~]\\s*[0-9])'
                
                matches = re.finditer(
                    flexible_pattern,
                    text_lower,
                    re.IGNORECASE
                )
                
                best_match = None
                highest_confidence = 0
                
                for match in matches:
                    try:
                        value_str = match.group(2)  # Get the second capturing group (the number)
                        if not value_str:
                            continue
                        
                        value = float(value_str)
                        
                        # Skip invalid ranges (numbers that are clearly too extreme or out of context)
                        # E.g., skip "70" from "Glucose: 70-100 mg/dL (reference range)"
                        match_context = text_lower[max(0, match.start() - 50):min(len(text_lower), match.end() + 50)]
                        
                        # Check if this looks like a reference range
                        if re.search(r'(?:reference\s+range|normal\s+range|range)', match_context):
                            # Skip if the next token looks like a range (e.g., "70 - 100")
                            after_value = text_lower[match.end():min(len(text_lower), match.end() + 20)]
                            if re.search(r'^(?:\s*(?:[-~]|to|and)\s*[0-9]+)', after_value):
                                continue
                        
                        # Higher confidence for matches with units immediately after
                        confidence = 0.5
                        after_text = text_lower[match.end():min(len(text_lower), match.end() + 10)]
                        if re.search(r'^\s*(?:mg|mmhg|%|unit)', after_text):
                            confidence = 1.0
                        
                        # Prefer first valid match with highest confidence
                        if confidence > highest_confidence or best_match is None:
                            best_match = (value, match.group(0), confidence)
                            highest_confidence = confidence
                    
                    except (ValueError, IndexError, TypeError):
                        continue
                
                if best_match:
                    value, raw_text, _ = best_match
                    
                    # Extract more context to get the unit (text after the matched value)
                    # Find the match end position in the original text
                    match_end_in_original = text_lower.find(raw_text) + len(raw_text)
                    # Get text after the match (up to 20 chars) to capture units
                    unit_context = text_lower[match_end_in_original:min(len(text_lower), match_end_in_original + 20)]
                    
                    # Combine raw text with unit context for better unit extraction
                    full_context = raw_text + ' ' + unit_context
                    unit = self._extract_unit(full_context)
                    
                    parameters[param_name] = {
                        'value': value,
                        'unit': unit,
                        'raw_text': raw_text
                    }
            except Exception as e:
                logger.debug(f"Error extracting {param_name}: {str(e)}")
                continue
        
        self.extracted_parameters = parameters
        return parameters
    
    def extract_from_table(self, table: List[List[str]]) -> Dict[str, Any]:
        """
        Extract parameters from tabular data (legacy format).
        
        Args:
            table: 2D list representing a table
            
        Returns:
            Extracted parameters from table
        """
        parameters = {}
        
        # Handle None or empty table
        if not table or not isinstance(table, list):
            return parameters
        
        for row in table:
            try:
                if not row or len(row) < 2:
                    continue
                
                test_name = str(row[0]).lower() if row[0] else ""
                value_str = str(row[1]) if len(row) > 1 and row[1] else ""
                
                if not value_str:
                    continue
                
                # Try to extract value
                value_match = re.search(r'([0-9]+\.?[0-9]*)', value_str)
                if value_match:
                    try:
                        value_str_match = value_match.group(1)
                        if not value_str_match:
                            continue
                        
                        value = float(value_str_match)
                        
                        # Match parameter
                        for param_name, pattern in self.TEST_PATTERNS.items():
                            if re.search(pattern, test_name, re.IGNORECASE):
                                unit = self._extract_unit(value_str)
                                parameters[param_name] = {
                                    'value': value,
                                    'unit': unit,
                                    'source': 'table'
                                }
                                break
                    except (ValueError, TypeError):
                        continue
            except Exception as e:
                logger.debug(f"Error processing table row: {str(e)}")
                continue
        
        return parameters
    
    def _extract_unit(self, text: str) -> str:
        """Extract unit from text."""
        for unit, pattern in self.UNIT_PATTERNS.items():
            if re.search(pattern, text):
                return unit
        return 'unknown'
    
    def extract_test_metadata(self, text: str) -> Dict[str, Any]:
        """
        Extract test date and test name from text.
        
        Args:
            text: Raw text from PDF
            
        Returns:
            Dictionary with metadata
        """
        metadata = {}
        
        # Extract date patterns (DD/MM/YYYY, DD-MM-YYYY, etc.)
        date_pattern = r'(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})'
        date_matches = re.findall(date_pattern, text)
        if date_matches:
            metadata['test_date'] = date_matches[-1]  # Usually the test date is near the end
        
        # Extract test type
        test_type_keywords = ['blood test', 'pathology', 'laboratory', 'lipid profile', 
                             'diabetes screening', 'complete blood count', 'cbc',
                             'liver function', 'kidney function', 'thyroid']
        for keyword in test_type_keywords:
            if keyword.lower() in text.lower():
                metadata['test_type'] = keyword
                break
        
        return metadata
    
    # =========================================================================
    # Enhanced Multi-Disease Extraction Methods
    # =========================================================================
    
    def extract_disease_features(self, text: str, tables: List = None,
                                 disease: str = None) -> Dict[str, Any]:
        """
        Extract features organized by disease category.
        
        This is the new method for multi-disease feature extraction.
        
        Args:
            text: Raw text from report
            tables: Extracted tables (optional)
            disease: Specific disease to extract (None = all diseases)
            
        Returns:
            Dictionary of disease features
        """
        if disease:
            feature_set = self.feature_extractor.extract_disease_features(
                disease, text, tables or []
            )
            return {disease: feature_set.to_dict()}
        
        return self.feature_extractor.extract_to_json(text, tables or [])
    
    def extract_ml_features(self, text: str, tables: List = None) -> Dict[str, Dict[str, Optional[float]]]:
        """
        Extract features formatted for ML model input.
        
        Returns only numeric values organized by disease.
        
        Args:
            text: Raw text from report
            tables: Extracted tables (optional)
            
        Returns:
            Dictionary of {disease: {feature_name: value}}
        """
        return self.feature_extractor.get_ml_features(text, tables or [])
    
    # =========================================================================
    # Combined Processing Methods
    # =========================================================================
    
    def process_report_text(self, text: str, tables: list = None) -> Dict[str, Any]:
        """
        Complete processing of report text and tables.
        
        This method provides both legacy parameters and new disease-specific
        features for maximum flexibility.
        
        Args:
            text: Raw text from PDF
            tables: Extracted tables from PDF
            
        Returns:
            Complete extracted report data with:
            - parameters: Legacy format parameters
            - disease_features: Multi-disease features
            - ml_features: ML-ready numeric features
            - metadata: Report metadata
            - confidence: Overall extraction confidence
        """
        result = {
            'parameters': {},
            'disease_features': {},
            'ml_features': {},
            'metadata': {},
            'confidence': 0
        }
        
        try:
            # Handle None or empty text
            if not text or not isinstance(text, str):
                return result
            
            # Extract legacy parameters from text
            text_params = self.extract_parameters(text)
            result['parameters'].update(text_params)
            
            # Extract parameters from tables (legacy)
            if tables and isinstance(tables, list):
                for table in tables:
                    try:
                        table_params = self.extract_from_table(table)
                        result['parameters'].update(table_params)
                    except Exception as e:
                        logger.debug(f"Error processing table: {str(e)}")
                        continue
            
            # Extract disease-specific features (new)
            try:
                result['disease_features'] = self.feature_extractor.extract_to_json(
                    text, tables or []
                )
            except Exception as e:
                logger.error(f"Error extracting disease features: {str(e)}")
                result['disease_features'] = {}
            
            # Extract ML-ready features
            try:
                result['ml_features'] = self.feature_extractor.get_ml_features(
                    text, tables or []
                )
            except Exception as e:
                logger.error(f"Error extracting ML features: {str(e)}")
                result['ml_features'] = {}
            
            # Extract metadata
            try:
                result['metadata'] = self.extract_test_metadata(text)
            except Exception as e:
                logger.debug(f"Error extracting metadata: {str(e)}")
                result['metadata'] = {}
            
            # Calculate confidence based on extraction results
            param_count = len(result['parameters'])
            disease_feature_count = sum(
                features.get('_extraction_summary', {}).get('extracted_count', 0)
                for disease, features in result['disease_features'].items()
                if not disease.startswith('_')
            )
            
            total_extracted = param_count + disease_feature_count
            result['confidence'] = min(total_extracted / 20.0, 1.0) if total_extracted > 0 else 0
            
            return result
            
        except Exception as e:
            logger.error(f"Error in process_report_text: {str(e)}")
            return result
    
    def process_for_disease(self, text: str, tables: list = None, 
                           disease: str = 'diabetes') -> Dict[str, Any]:
        """
        Process report for a specific disease.
        
        Optimized method when only one disease's features are needed.
        
        Args:
            text: Raw text from PDF
            tables: Extracted tables from PDF
            disease: Disease to extract features for
            
        Returns:
            Disease-specific features and metadata
        """
        if disease not in get_supported_diseases():
            raise ValueError(f"Unknown disease: {disease}. "
                           f"Available: {get_supported_diseases()}")
        
        result = {
            'disease': disease,
            'features': {},
            'ml_features': {},
            'metadata': {},
            'confidence': 0
        }
        
        try:
            if not text:
                return result
            
            # Extract features for specific disease
            feature_set = self.feature_extractor.extract_disease_features(
                disease, text, tables or []
            )
            
            result['features'] = feature_set.to_dict()
            result['ml_features'] = feature_set.get_ml_features()
            result['metadata'] = self.extract_test_metadata(text)
            
            # Calculate confidence
            summary = result['features'].get('_extraction_summary', {})
            extracted = summary.get('extracted_count', 0)
            total = summary.get('total_features', 1)
            result['confidence'] = extracted / total if total > 0 else 0
            
            return result
            
        except Exception as e:
            logger.error(f"Error processing for disease {disease}: {str(e)}")
            return result
    
    # =========================================================================
    # Utility Methods
    # =========================================================================
    
    def get_supported_diseases(self) -> List[str]:
        """Get list of supported diseases."""
        return get_supported_diseases()
    
    def get_disease_features(self, disease: str) -> List[str]:
        """Get list of features for a specific disease."""
        return get_disease_features(disease)
    
    def get_extraction_summary(self) -> Dict[str, Any]:
        """Get summary of last extraction."""
        return {
            'legacy_parameters': list(self.extracted_parameters.keys()),
            'supported_diseases': get_supported_diseases(),
            'extraction_log': self.feature_extractor.get_extraction_log() if self.debug else []
        }


# =============================================================================
# Convenience Functions
# =============================================================================

def process_medical_text(text: str, tables: list = None, 
                        disease: str = None) -> Dict[str, Any]:
    """
    Convenience function for processing medical text.
    
    Args:
        text: Raw text from report
        tables: Extracted tables (optional)
        disease: Specific disease (None = all diseases)
        
    Returns:
        Processed extraction results
    """
    processor = NLPProcessor()
    
    if disease:
        return processor.process_for_disease(text, tables, disease)
    
    return processor.process_report_text(text, tables)


# =============================================================================
# Module Exports
# =============================================================================

__all__ = [
    'NLPProcessor',
    'process_medical_text',
    # Re-exports
    'get_supported_diseases',
    'get_disease_features',
]
