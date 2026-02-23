"""
=============================================================================
EarlyCare - PDF Extraction Service
=============================================================================
Extract text, tables, and medical features from PDF lab reports.

This module provides:
- Raw text extraction from PDF files
- Table extraction and parsing
- Multi-disease medical feature extraction
- OCR support for scanned PDFs (when pytesseract is available)
- Structured output for ML model input

Author: EarlyCare ML Team
Version: 2.0.0
=============================================================================
"""

import pdfplumber
import re
import logging
from typing import Dict, Any, List, Optional, Tuple
from pathlib import Path

# Import the new medical feature extractor
from .medical_feature_extractor import (
    MedicalFeatureExtractor, 
    LegacyExtractor,
    extract_medical_features,
    get_supported_diseases,
    get_disease_features,
    ExtractionConfidence,
    ExtractedValue,
    DiseaseFeatureSet
)

# Try to import OCR support
try:
    import pytesseract
    from PIL import Image
    import pdf2image
    OCR_AVAILABLE = True
except ImportError:
    OCR_AVAILABLE = False

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class PDFExtractor:
    """
    Enhanced PDF extractor with multi-disease medical feature extraction.
    
    This class handles:
    - Raw text extraction from digital PDFs
    - OCR text extraction from scanned PDFs
    - Table extraction and normalization
    - Multi-disease feature extraction (diabetes, heart disease, etc.)
    - Backward compatible single-parameter extraction
    
    Example Usage:
        >>> extractor = PDFExtractor()
        >>> result = extractor.extract_medical_report(pdf_path)
        >>> diabetes_features = result['disease_features']['diabetes']
        >>> all_parameters = result['parameters']
    """
    
    def __init__(self, use_ocr: bool = True, debug: bool = False):
        """
        Initialize PDF extractor.
        
        Args:
            use_ocr: Enable OCR for scanned PDFs (requires pytesseract)
            debug: Enable debug logging for extraction
        """
        self.text = ""
        self.tables = []
        self.use_ocr = use_ocr and OCR_AVAILABLE
        self.debug = debug
        
        # Initialize medical feature extractor
        self.feature_extractor = MedicalFeatureExtractor(debug=debug)
        self.legacy_extractor = LegacyExtractor()
        
        if use_ocr and not OCR_AVAILABLE:
            logger.warning("OCR requested but pytesseract/pdf2image not available. "
                          "Install with: pip install pytesseract pdf2image pillow")
    
    def extract_text(self, pdf_path: str) -> str:
        """
        Extract raw text from PDF.
        
        Attempts digital text extraction first, falls back to OCR if needed.
        
        Args:
            pdf_path: Path to PDF file
            
        Returns:
            Extracted text
            
        Raises:
            Exception: If text extraction fails
        """
        try:
            with pdfplumber.open(pdf_path) as pdf:
                text = ""
                for page in pdf.pages:
                    page_text = page.extract_text()
                    if page_text:
                        text += page_text + "\n"
                
                # If no text extracted and OCR is available, try OCR
                if not text.strip() and self.use_ocr:
                    logger.info("No digital text found, attempting OCR extraction...")
                    text = self._extract_text_ocr(pdf_path)
                
                self.text = text
                return text
                
        except Exception as e:
            logger.error(f"Error extracting text from PDF: {str(e)}")
            raise Exception(f"Error extracting text from PDF: {str(e)}")
    
    def _extract_text_ocr(self, pdf_path: str) -> str:
        """
        Extract text using OCR for scanned PDFs.
        
        Args:
            pdf_path: Path to PDF file
            
        Returns:
            OCR extracted text
        """
        if not OCR_AVAILABLE:
            return ""
        
        try:
            # Convert PDF to images
            images = pdf2image.convert_from_path(pdf_path)
            
            text = ""
            for i, image in enumerate(images):
                # Apply OCR to each page
                page_text = pytesseract.image_to_string(image)
                text += page_text + "\n"
                logger.debug(f"OCR completed for page {i + 1}")
            
            return text
            
        except Exception as e:
            logger.error(f"OCR extraction failed: {str(e)}")
            return ""
    
    def extract_tables(self, pdf_path: str) -> List[List[List[str]]]:
        """
        Extract tables from PDF.
        
        Args:
            pdf_path: Path to PDF file
            
        Returns:
            List of extracted tables (each table is a 2D list)
            
        Raises:
            Exception: If table extraction fails
        """
        try:
            with pdfplumber.open(pdf_path) as pdf:
                tables = []
                for page_num, page in enumerate(pdf.pages):
                    page_tables = page.extract_tables()
                    if page_tables:
                        for table in page_tables:
                            # Clean and normalize table
                            cleaned_table = self._clean_table(table)
                            if cleaned_table:
                                tables.append(cleaned_table)
                        logger.debug(f"Extracted {len(page_tables)} tables from page {page_num + 1}")
                
                self.tables = tables
                return tables
                
        except Exception as e:
            logger.error(f"Error extracting tables from PDF: {str(e)}")
            raise Exception(f"Error extracting tables from PDF: {str(e)}")
    
    def _clean_table(self, table: List[List[str]]) -> List[List[str]]:
        """
        Clean and normalize extracted table.
        
        Args:
            table: Raw extracted table
            
        Returns:
            Cleaned table
        """
        if not table:
            return []
        
        cleaned = []
        for row in table:
            if not row:
                continue
            
            cleaned_row = []
            for cell in row:
                if cell is None:
                    cleaned_row.append("")
                else:
                    # Clean cell content
                    cell_str = str(cell).strip()
                    # Remove excessive whitespace
                    cell_str = re.sub(r'\s+', ' ', cell_str)
                    cleaned_row.append(cell_str)
            
            # Only include rows with actual content
            if any(cell for cell in cleaned_row):
                cleaned.append(cleaned_row)
        
        return cleaned
    
    def extract_all(self, pdf_path: str) -> Dict[str, Any]:
        """
        Extract both text and tables from PDF.
        
        This is the basic extraction method that returns raw text and tables
        without medical feature processing.
        
        Args:
            pdf_path: Path to PDF file
            
        Returns:
            Dictionary with extracted text and tables
        """
        text = self.extract_text(pdf_path)
        tables = self.extract_tables(pdf_path)
        
        return {
            'text': text,
            'tables': tables
        }
    
    def extract_medical_report(self, pdf_path: str, 
                               diseases: List[str] = None) -> Dict[str, Any]:
        """
        Extract complete medical report with disease-specific features.
        
        This is the main method for extracting medical features from lab reports.
        It extracts raw content and then processes it through the medical
        feature extractor to identify disease-specific parameters.
        
        Args:
            pdf_path: Path to PDF file
            diseases: List of diseases to extract (None = all)
            
        Returns:
            Complete extraction result with:
            - raw_text: Original extracted text
            - tables: Extracted tables
            - disease_features: Disease-specific extracted features
            - parameters: Legacy format parameters (backward compatible)
            - metadata: Extraction metadata
        """
        # Extract raw content
        raw_content = self.extract_all(pdf_path)
        text = raw_content['text']
        tables = raw_content['tables']
        
        # Extract medical features for specified diseases
        if diseases:
            disease_features = {}
            for disease in diseases:
                if disease in get_supported_diseases():
                    feature_set = self.feature_extractor.extract_disease_features(
                        disease, text, tables
                    )
                    disease_features[disease] = feature_set.to_dict()
                else:
                    logger.warning(f"Unknown disease: {disease}. Skipping.")
        else:
            # Extract all diseases
            disease_features = self.feature_extractor.extract_to_json(text, tables)
        
        # Extract legacy format parameters for backward compatibility
        legacy_params = self.legacy_extractor.extract_parameters(text)
        
        # Build result
        result = {
            'raw_text': text,
            'tables': tables,
            'disease_features': disease_features,
            'parameters': legacy_params,  # Backward compatible
            'metadata': {
                'file_path': str(pdf_path),
                'ocr_used': self.use_ocr and not text,
                'tables_found': len(tables),
                'diseases_analyzed': diseases or get_supported_diseases(),
                'extraction_summary': self._get_extraction_summary(disease_features)
            }
        }
        
        return result
    
    def _get_extraction_summary(self, disease_features: Dict[str, Any]) -> Dict[str, Any]:
        """
        Generate extraction summary statistics.
        
        Args:
            disease_features: Extracted disease features
            
        Returns:
            Summary statistics
        """
        summary = {
            'total_features_extracted': 0,
            'total_features_missing': 0,
            'by_disease': {}
        }
        
        for disease, features in disease_features.items():
            if disease.startswith('_'):
                continue
            
            if isinstance(features, dict) and '_extraction_summary' in features:
                disease_summary = features['_extraction_summary']
                summary['by_disease'][disease] = disease_summary
                summary['total_features_extracted'] += disease_summary.get('extracted_count', 0)
                summary['total_features_missing'] += disease_summary.get('missing_count', 0)
        
        return summary
    
    def extract_for_ml(self, pdf_path: str, 
                       disease: str = None) -> Dict[str, Dict[str, Optional[float]]]:
        """
        Extract features formatted for ML model input.
        
        Returns only numeric values, organized by disease, suitable for
        direct input to machine learning models.
        
        Args:
            pdf_path: Path to PDF file
            disease: Specific disease (None = all diseases)
            
        Returns:
            Dictionary of {disease: {feature_name: value}}
        """
        raw_content = self.extract_all(pdf_path)
        text = raw_content['text']
        tables = raw_content['tables']
        
        return self.feature_extractor.get_ml_features(text, tables)
    
    def get_supported_diseases(self) -> List[str]:
        """Get list of supported diseases for extraction."""
        return get_supported_diseases()
    
    def get_disease_features(self, disease: str) -> List[str]:
        """Get list of features for a specific disease."""
        return get_disease_features(disease)
    
    # =========================================================================
    # Backward Compatibility Methods
    # =========================================================================
    
    def extract_parameters(self, text: str) -> Dict[str, Any]:
        """
        Legacy method: Extract parameters from text.
        
        This method maintains backward compatibility with the original API.
        
        Args:
            text: Raw text from PDF
            
        Returns:
            Dictionary of parameters in legacy format
        """
        return self.legacy_extractor.extract_parameters(text)


# =============================================================================
# Convenience Functions
# =============================================================================

def extract_from_pdf(pdf_path: str, 
                    diseases: List[str] = None,
                    use_ocr: bool = True,
                    debug: bool = False) -> Dict[str, Any]:
    """
    Convenience function to extract medical features from a PDF.
    
    Args:
        pdf_path: Path to PDF file
        diseases: List of diseases to extract (None = all)
        use_ocr: Enable OCR for scanned PDFs
        debug: Enable debug logging
        
    Returns:
        Complete extraction result
    """
    extractor = PDFExtractor(use_ocr=use_ocr, debug=debug)
    return extractor.extract_medical_report(pdf_path, diseases)


def extract_ml_features(pdf_path: str) -> Dict[str, Dict[str, Optional[float]]]:
    """
    Convenience function to extract ML-ready features from a PDF.
    
    Args:
        pdf_path: Path to PDF file
        
    Returns:
        Dictionary of numeric features by disease
    """
    extractor = PDFExtractor()
    return extractor.extract_for_ml(pdf_path)


# =============================================================================
# Module Exports
# =============================================================================

__all__ = [
    'PDFExtractor',
    'extract_from_pdf',
    'extract_ml_features',
    # Re-export from medical_feature_extractor for convenience
    'MedicalFeatureExtractor',
    'extract_medical_features',
    'get_supported_diseases',
    'get_disease_features',
]
