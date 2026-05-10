"""
=============================================================================
EarlyCare - Advanced NLP Text Preprocessor
=============================================================================
This module handles cleaning and preprocessing of extracted medical report text.
It performs noise removal, medical term normalization, abbreviation handling,
and converts raw OCR/PDF text into clean, standardized format.

Author: EarlyCare ML Team
Version: 1.0.0
=============================================================================
"""

import re
import string
from typing import Dict, List, Tuple, Optional, Any
from collections import defaultdict

# Try to import NLP libraries with fallbacks
try:
    import nltk
    from nltk.tokenize import word_tokenize, sent_tokenize
    from nltk.stem import WordNetLemmatizer
    from nltk.corpus import stopwords
    NLTK_AVAILABLE = True
except ImportError:
    NLTK_AVAILABLE = False
    print("Warning: NLTK not available. Using basic tokenization.")


class MedicalTextPreprocessor:
    """
    Advanced text preprocessor for medical report documents.
    
    This class handles:
    1. Noise and symbol removal from OCR text
    2. Medical term normalization and standardization
    3. Abbreviation expansion
    4. Spelling correction for medical terms
    5. Tokenization and lemmatization
    
    Example Usage:
        >>> preprocessor = MedicalTextPreprocessor()
        >>> clean_text = preprocessor.preprocess("FBS: 126 mg/dL, HbA1C 6.5%")
        >>> print(clean_text)
    """
    
    # =========================================================================
    # Medical Abbreviation Dictionary
    # Maps common abbreviations to their full forms
    # =========================================================================
    MEDICAL_ABBREVIATIONS = {
        # Blood Sugar Related
        'fbs': 'fasting blood sugar',
        'rbs': 'random blood sugar',
        'ppbs': 'post prandial blood sugar',
        'ogtt': 'oral glucose tolerance test',
        'hba1c': 'hemoglobin a1c',
        'a1c': 'hemoglobin a1c',
        
        # Lipid Profile
        'tc': 'total cholesterol',
        'ldl': 'low density lipoprotein',
        'hdl': 'high density lipoprotein',
        'vldl': 'very low density lipoprotein',
        'tg': 'triglycerides',
        'trg': 'triglycerides',
        
        # Blood Pressure
        'bp': 'blood pressure',
        'sbp': 'systolic blood pressure',
        'dbp': 'diastolic blood pressure',
        'map': 'mean arterial pressure',
        
        # Kidney Function
        'bun': 'blood urea nitrogen',
        'gfr': 'glomerular filtration rate',
        'egfr': 'estimated glomerular filtration rate',
        'acr': 'albumin creatinine ratio',
        
        # Liver Function
        'ast': 'aspartate aminotransferase',
        'alt': 'alanine aminotransferase',
        'alp': 'alkaline phosphatase',
        'ggt': 'gamma glutamyl transferase',
        'sgot': 'serum glutamic oxaloacetic transaminase',
        'sgpt': 'serum glutamic pyruvic transaminase',
        
        # Blood Count
        'rbc': 'red blood cell',
        'wbc': 'white blood cell',
        'hb': 'hemoglobin',
        'hgb': 'hemoglobin',
        'hct': 'hematocrit',
        'mcv': 'mean corpuscular volume',
        'mch': 'mean corpuscular hemoglobin',
        'mchc': 'mean corpuscular hemoglobin concentration',
        'plt': 'platelet',
        'esr': 'erythrocyte sedimentation rate',
        
        # Thyroid
        'tsh': 'thyroid stimulating hormone',
        't3': 'triiodothyronine',
        't4': 'thyroxine',
        'ft3': 'free triiodothyronine',
        'ft4': 'free thyroxine',
        
        # Others
        'bmi': 'body mass index',
        'hr': 'heart rate',
        'ecg': 'electrocardiogram',
        'ekg': 'electrocardiogram',
    }
    
    # =========================================================================
    # Unit Normalization Mapping
    # Standardizes various unit representations
    # =========================================================================
    UNIT_NORMALIZATIONS = {
        # Concentration units
        r'mg/dl': 'mg/dL',
        r'mg/dL': 'mg/dL',
        r'mgdl': 'mg/dL',
        r'mg per dl': 'mg/dL',
        r'milligram per deciliter': 'mg/dL',
        r'mmol/l': 'mmol/L',
        r'mmol/L': 'mmol/L',
        r'mmoll': 'mmol/L',
        r'mg/l': 'mg/L',
        r'µg/dl': 'µg/dL',
        r'ug/dl': 'µg/dL',
        
        # Pressure units
        r'mm hg': 'mmHg',
        r'mm Hg': 'mmHg',
        r'mmhg': 'mmHg',
        r'mm of hg': 'mmHg',
        
        # Cell counts
        r'/cmm': '/mm³',
        r'/cumm': '/mm³',
        r'/mm3': '/mm³',
        r'cells/ul': 'cells/µL',
        r'cells/mcl': 'cells/µL',
        
        # Percentage
        r'percent': '%',
        r'pct': '%',
    }
    
    # =========================================================================
    # Common Spelling Variations and Corrections
    # =========================================================================
    SPELLING_CORRECTIONS = {
        'glucos': 'glucose',
        'glocose': 'glucose',
        'gloucose': 'glucose',
        'glcose': 'glucose',
        'cholestreol': 'cholesterol',
        'cholestrol': 'cholesterol',
        'colesterol': 'cholesterol',
        'cholesteral': 'cholesterol',
        'triglycrides': 'triglycerides',
        'triglyceride': 'triglycerides',
        'triglycerids': 'triglycerides',
        'hemoglobin': 'hemoglobin',
        'haemoglobin': 'hemoglobin',
        'hemoglobn': 'hemoglobin',
        'presure': 'pressure',
        'presssure': 'pressure',
        'systlic': 'systolic',
        'diastlic': 'diastolic',
        'creatinin': 'creatinine',
        'creatinne': 'creatinine',
        'bilrubin': 'bilirubin',
        'bilirbin': 'bilirubin',
        'protien': 'protein',
        'albumen': 'albumin',
        'urnie': 'urine',
        'serim': 'serum',
    }
    
    def __init__(self, expand_abbreviations: bool = True,
                 normalize_units: bool = True,
                 correct_spelling: bool = True):
        """
        Initialize the Medical Text Preprocessor.
        
        Args:
            expand_abbreviations: Whether to expand medical abbreviations
            normalize_units: Whether to standardize measurement units
            correct_spelling: Whether to apply spelling corrections
        """
        self.expand_abbreviations = expand_abbreviations
        self.normalize_units = normalize_units
        self.correct_spelling = correct_spelling
        
        # Initialize NLTK components if available
        if NLTK_AVAILABLE:
            try:
                nltk.data.find('tokenizers/punkt')
            except LookupError:
                nltk.download('punkt', quiet=True)
            try:
                nltk.data.find('corpora/wordnet')
            except LookupError:
                nltk.download('wordnet', quiet=True)
            try:
                nltk.data.find('corpora/stopwords')
            except LookupError:
                nltk.download('stopwords', quiet=True)
            
            self.lemmatizer = WordNetLemmatizer()
            self.stop_words = set(stopwords.words('english'))
            # Keep medical-relevant stop words
            self.stop_words -= {'no', 'not', 'negative', 'positive', 'normal', 'abnormal'}
        else:
            self.lemmatizer = None
            self.stop_words = set()
        
        # Statistics tracking
        self.preprocessing_stats = defaultdict(int)
    
    def preprocess(self, text: str, preserve_numbers: bool = True) -> str:
        """
        Main preprocessing pipeline for medical text.
        
        Applies all preprocessing steps in optimal order:
        1. Basic cleaning (whitespace, special chars)
        2. Spelling correction
        3. Abbreviation expansion
        4. Unit normalization
        5. Final cleanup
        
        Args:
            text: Raw text from PDF/OCR
            preserve_numbers: Keep numeric values intact
            
        Returns:
            Cleaned and normalized text
        """
        if not text or not isinstance(text, str):
            return ""
        
        # Reset stats for this run
        self.preprocessing_stats.clear()
        
        # Step 1: Basic cleaning
        text = self._remove_noise(text)
        
        # Step 2: Correct common spelling errors
        if self.correct_spelling:
            text = self._correct_spelling(text)
        
        # Step 3: Expand abbreviations
        if self.expand_abbreviations:
            text = self._expand_abbreviations(text)
        
        # Step 4: Normalize units
        if self.normalize_units:
            text = self._normalize_units(text)
        
        # Step 5: Final cleanup
        text = self._final_cleanup(text)
        
        return text
    
    def _remove_noise(self, text: str) -> str:
        """
        Remove noise and irrelevant content from text.
        
        Handles:
        - OCR artifacts and garbage characters
        - Excessive whitespace and newlines
        - Page numbers and headers/footers
        - Special symbols (keeping medical relevant ones)
        
        Args:
            text: Raw input text
            
        Returns:
            Text with noise removed
        """
        # Remove non-printable characters except newlines and tabs
        text = ''.join(char for char in text 
                      if char.isprintable() or char in '\n\t')
        
        # Remove common OCR artifacts
        ocr_artifacts = [
            r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]',  # Control characters
            r'[^\x00-\x7F]+',  # Keep only ASCII for now (TODO: handle unicode)
            r'_{3,}',  # Multiple underscores (often OCR noise)
            r'-{3,}',  # Multiple dashes (separators)
            r'\.{4,}',  # Multiple dots
            r'\*{3,}',  # Multiple asterisks
        ]
        
        for pattern in ocr_artifacts:
            text = re.sub(pattern, ' ', text)
        
        # Remove page numbers (common patterns)
        text = re.sub(r'(?:page|pg\.?)\s*\d+\s*(?:of\s*\d+)?', '', text, flags=re.IGNORECASE)
        
        # Remove timestamps and dates in headers (preserve in content)
        # Only remove if at start/end of lines
        text = re.sub(r'^.*(?:printed|generated|report\s+date).*$', '', text, 
                     flags=re.MULTILINE | re.IGNORECASE)
        
        # Normalize whitespace
        text = re.sub(r'[ \t]+', ' ', text)  # Multiple spaces to single
        text = re.sub(r'\n\s*\n', '\n\n', text)  # Multiple newlines to double
        
        self.preprocessing_stats['noise_patterns_removed'] += 1
        
        return text.strip()
    
    def _correct_spelling(self, text: str) -> str:
        """
        Correct common medical spelling variations.
        
        Uses a dictionary-based approach optimized for medical terms.
        Does NOT correct non-medical words to avoid false corrections.
        
        Args:
            text: Input text
            
        Returns:
            Text with spelling corrections applied
        """
        words = text.split()
        corrected_words = []
        
        for word in words:
            # Preserve case for comparison
            word_lower = word.lower()
            
            # Check if word needs correction
            if word_lower in self.SPELLING_CORRECTIONS:
                correction = self.SPELLING_CORRECTIONS[word_lower]
                
                # Preserve original capitalization pattern
                if word.isupper():
                    corrected_words.append(correction.upper())
                elif word[0].isupper():
                    corrected_words.append(correction.capitalize())
                else:
                    corrected_words.append(correction)
                
                self.preprocessing_stats['spelling_corrections'] += 1
            else:
                corrected_words.append(word)
        
        return ' '.join(corrected_words)
    
    def _expand_abbreviations(self, text: str) -> str:
        """
        Expand medical abbreviations to full forms.
        
        Uses word boundary matching to avoid partial matches.
        Preserves the abbreviation in parentheses after expansion.
        
        Args:
            text: Input text
            
        Returns:
            Text with abbreviations expanded
        """
        for abbrev, expansion in self.MEDICAL_ABBREVIATIONS.items():
            # Match whole words only (case-insensitive)
            pattern = rf'\b{re.escape(abbrev)}\b'
            
            # Replace with expansion, keeping original abbrev in parentheses
            def replace_func(match):
                self.preprocessing_stats['abbreviations_expanded'] += 1
                original = match.group(0)
                # Preserve capitalization
                if original.isupper():
                    return f"{expansion.upper()} ({original})"
                return f"{expansion} ({original.upper()})"
            
            text = re.sub(pattern, replace_func, text, flags=re.IGNORECASE)
        
        return text
    
    def _normalize_units(self, text: str) -> str:
        """
        Standardize measurement units to consistent format.
        
        Handles various representations of the same unit
        and normalizes them to standard medical notation.
        
        Args:
            text: Input text
            
        Returns:
            Text with normalized units
        """
        for pattern, normalized in self.UNIT_NORMALIZATIONS.items():
            text = re.sub(rf'\b{pattern}\b', normalized, text, flags=re.IGNORECASE)
            self.preprocessing_stats['units_normalized'] += 1
        
        return text
    
    def _final_cleanup(self, text: str) -> str:
        """
        Apply final cleanup operations.
        
        - Remove extra whitespace
        - Fix punctuation spacing
        - Ensure consistent formatting
        
        Args:
            text: Preprocessed text
            
        Returns:
            Final cleaned text
        """
        # Fix common punctuation issues
        text = re.sub(r'\s+([,.:;])', r'\1', text)  # No space before punctuation
        text = re.sub(r'([,.:;])(?=[^\s\d])', r'\1 ', text)  # Space after punctuation
        
        # Fix spacing around numbers with units
        text = re.sub(r'(\d)\s+(%|mg|mmol|mmHg)', r'\1\2', text)
        
        # Remove duplicate spaces
        text = re.sub(r' +', ' ', text)
        
        return text.strip()
    
    def tokenize(self, text: str, remove_stopwords: bool = False) -> List[str]:
        """
        Tokenize text into individual words/tokens.
        
        Uses NLTK tokenizer if available, falls back to basic split.
        Optionally removes stopwords while keeping medical terms.
        
        Args:
            text: Input text
            remove_stopwords: Whether to remove common stopwords
            
        Returns:
            List of tokens
        """
        if NLTK_AVAILABLE:
            tokens = word_tokenize(text.lower())
        else:
            # Basic tokenization fallback
            tokens = re.findall(r'\b\w+\b', text.lower())
        
        if remove_stopwords and self.stop_words:
            tokens = [t for t in tokens if t not in self.stop_words]
        
        return tokens
    
    def lemmatize(self, tokens: List[str]) -> List[str]:
        """
        Lemmatize tokens to their base forms.
        
        Useful for normalizing different word forms
        (e.g., 'testing', 'tested', 'tests' -> 'test')
        
        Args:
            tokens: List of tokens
            
        Returns:
            List of lemmatized tokens
        """
        if self.lemmatizer is None:
            return tokens
        
        return [self.lemmatizer.lemmatize(token) for token in tokens]
    
    def sentence_tokenize(self, text: str) -> List[str]:
        """
        Split text into sentences.
        
        Handles medical report formatting which may not follow
        standard sentence patterns.
        
        Args:
            text: Input text
            
        Returns:
            List of sentences
        """
        if NLTK_AVAILABLE:
            sentences = sent_tokenize(text)
        else:
            # Basic sentence splitting
            sentences = re.split(r'[.!?]+', text)
        
        return [s.strip() for s in sentences if s.strip()]
    
    def extract_sections(self, text: str) -> Dict[str, str]:
        """
        Extract common sections from medical reports.
        
        Identifies and separates different report sections
        like Patient Info, Test Results, Summary, etc.
        
        Args:
            text: Full report text
            
        Returns:
            Dictionary mapping section names to content
        """
        sections = {}
        
        # Common section headers in medical reports
        section_patterns = [
            (r'patient\s*(?:information|details?|data)', 'patient_info'),
            (r'test\s*results?|lab(?:oratory)?\s*results?', 'test_results'),
            (r'clinical\s*(?:notes?|observations?)', 'clinical_notes'),
            (r"(?:physician|doctor)['\s]*(?:notes?|comments?)", 'physician_notes'),
            (r'(?:final\s*)?diagnosis', 'diagnosis'),
            (r'recommendations?|suggestions?', 'recommendations'),
            (r'summary|conclusion', 'summary'),
            (r'history|medical\s*history', 'history'),
        ]
        
        # Convert text to lowercase for matching
        text_lower = text.lower()
        
        for pattern, section_name in section_patterns:
            match = re.search(pattern, text_lower)
            if match:
                start_pos = match.end()
                
                # Find end of section (next section header or end of text)
                end_pos = len(text)
                for other_pattern, _ in section_patterns:
                    if other_pattern != pattern:
                        next_match = re.search(other_pattern, text_lower[start_pos:])
                        if next_match:
                            end_pos = min(end_pos, start_pos + next_match.start())
                
                section_content = text[start_pos:end_pos].strip()
                if section_content:
                    sections[section_name] = section_content
        
        return sections
    
    def get_preprocessing_stats(self) -> Dict[str, int]:
        """
        Get statistics from the last preprocessing run.
        
        Returns:
            Dictionary of preprocessing statistics
        """
        return dict(self.preprocessing_stats)
    
    def clean_for_nlp(self, text: str) -> str:
        """
        Prepare text specifically for NLP analysis.
        
        Additional cleaning for downstream NLP tasks:
        - Removes all punctuation except hyphens in compound words
        - Converts to lowercase
        - Tokenizes and rejoins
        
        Args:
            text: Preprocessed text
            
        Returns:
            NLP-ready text
        """
        # First apply standard preprocessing
        text = self.preprocess(text)
        
        # Convert to lowercase
        text = text.lower()
        
        # Remove punctuation but keep hyphens in compound words
        text = re.sub(r'[^\w\s-]', ' ', text)
        text = re.sub(r'(?<!\w)-|-(?!\w)', ' ', text)  # Remove standalone hyphens
        
        # Remove extra spaces
        text = re.sub(r'\s+', ' ', text)
        
        return text.strip()


class MedicalValueExtractor:
    """
    Extract numerical values and their associated parameters from text.
    
    This class specifically focuses on extracting medical test values
    along with their units and context, converting unstructured text
    to structured numerical features.
    """
    
    # Pattern templates for extracting values
    VALUE_PATTERNS = {
        'glucose': [
            r'(?:fasting\s+)?(?:blood\s+)?(?:sugar|glucose)(?:\s*\([^)]*\))?\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mmol/L)?',
            r'fbs\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mmol/L)?',
            r'rbs\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mmol/L)?',
        ],
        'hba1c': [
            r'(?:hba1c|hemoglobin\s*a1c|glycated\s*hemo?globin)\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(%)?',
            r'a1c\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(%)?',
        ],
        'cholesterol': [
            r'(?:total\s+)?cholesterol\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mmol/L)?',
            r'tc\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mmol/L)?',
        ],
        'ldl': [
            r'(?:ldl(?:\s+cholesterol)?|low\s+density\s+lipoprotein)\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mmol/L)?',
        ],
        'hdl': [
            r'(?:hdl(?:\s+cholesterol)?|high\s+density\s+lipoprotein)\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mmol/L)?',
        ],
        'triglycerides': [
            r'(?:triglycerides?|tg|trg)\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|mmol/L)?',
        ],
        'systolic_bp': [
            r'(?:systolic|sys)(?:\s+(?:blood\s+)?pressure)?\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mmHg)?',
            r'(?:blood\s+pressure|bp)\s*[:\-=]?\s*(\d+)\s*/\s*\d+\s*(mmHg)?',
        ],
        'diastolic_bp': [
            r'(?:diastolic|dia)(?:\s+(?:blood\s+)?pressure)?\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mmHg)?',
            r'(?:blood\s+pressure|bp)\s*[:\-=]?\s*\d+\s*/\s*(\d+)\s*(mmHg)?',
        ],
        'creatinine': [
            r'(?:serum\s+)?creatinine\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL|µmol/L)?',
        ],
        'bun': [
            r'(?:blood\s+urea\s+nitrogen|bun)\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(mg/dL)?',
        ],
        'hemoglobin': [
            r'(?:hemoglobin|hgb|hb)(?:\s*\([^)]*\))?\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(g/dL|g/L)?',
        ],
        'bmi': [
            r'(?:body\s+mass\s+index|bmi)\s*[:\-=]?\s*(\d+(?:\.\d+)?)\s*(kg/m2|kg/m²)?',
        ],
    }
    
    def __init__(self):
        """Initialize the value extractor."""
        self.extraction_results = {}
    
    def extract_all_values(self, text: str) -> Dict[str, Dict[str, Any]]:
        """
        Extract all medical values from text.
        
        Args:
            text: Preprocessed medical text
            
        Returns:
            Dictionary mapping parameter names to their values and metadata
        """
        results = {}
        text_lower = text.lower()
        
        for param_name, patterns in self.VALUE_PATTERNS.items():
            for pattern in patterns:
                matches = re.finditer(pattern, text_lower, re.IGNORECASE)
                for match in matches:
                    try:
                        value = float(match.group(1))
                        unit = match.group(2) if len(match.groups()) > 1 else None
                        
                        # Only update if we don't have a value yet or this one has units
                        if param_name not in results or (unit and not results[param_name].get('unit')):
                            results[param_name] = {
                                'value': value,
                                'unit': unit,
                                'raw_match': match.group(0),
                                'confidence': 0.9 if unit else 0.7
                            }
                    except (ValueError, IndexError):
                        continue
        
        self.extraction_results = results
        return results
    
    def to_feature_vector(self, results: Dict[str, Dict[str, Any]], 
                          feature_order: List[str] = None) -> List[float]:
        """
        Convert extracted values to a feature vector for ML models.
        
        Args:
            results: Extracted values dictionary
            feature_order: Order of features in the vector
            
        Returns:
            List of float values (uses 0.0 for missing values)
        """
        if feature_order is None:
            feature_order = list(self.VALUE_PATTERNS.keys())
        
        vector = []
        for feature in feature_order:
            if feature in results:
                vector.append(results[feature]['value'])
            else:
                vector.append(0.0)  # Use 0 for missing values
        
        return vector


# Convenience function for quick text preprocessing
def preprocess_medical_text(text: str) -> str:
    """
    Quick preprocessing function for medical text.
    
    Args:
        text: Raw medical text
        
    Returns:
        Preprocessed text
    """
    preprocessor = MedicalTextPreprocessor()
    return preprocessor.preprocess(text)


# Convenience function for extracting values
def extract_medical_values(text: str) -> Dict[str, Dict[str, Any]]:
    """
    Quick extraction of medical values from text.
    
    Args:
        text: Medical report text
        
    Returns:
        Dictionary of extracted values
    """
    preprocessor = MedicalTextPreprocessor()
    clean_text = preprocessor.preprocess(text)
    extractor = MedicalValueExtractor()
    return extractor.extract_all_values(clean_text)
