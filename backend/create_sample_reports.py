"""
create_sample_reports.py
========================
Generate 20 realistic sample medical PDF reports for testing the EarlyCare platform.
  • 5 Diabetes reports
  • 5 Heart Disease reports
  • 5 Hypertension reports
  • 5 Cholesterol reports

Output: backend/sample_reports/
Usage:  python create_sample_reports.py
"""

import os
from pathlib import Path
from datetime import datetime, timedelta
import random

# ── reportlab ──────────────────────────────────────────────────────────────
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT

# ──────────────────────────────────────────────────────────────────────────
#  COLOUR PALETTE
# ──────────────────────────────────────────────────────────────────────────
BLUE_DARK  = colors.HexColor('#1a3a6b')
BLUE_MID   = colors.HexColor('#2563eb')
BLUE_LIGHT = colors.HexColor('#dbeafe')
YELLOW_BG  = colors.HexColor('#fef9c3')
YELLOW_BDR = colors.HexColor('#fbbf24')
RED_FLAG   = colors.HexColor('#dc2626')
GREEN_FLAG = colors.HexColor('#16a34a')
GREY_TEXT  = colors.HexColor('#6b7280')
GREY_ROW   = colors.HexColor('#f8fafc')
GREY_HDR   = colors.HexColor('#e2e8f0')

OUTPUT_DIR = Path(__file__).parent / 'sample_reports'
OUTPUT_DIR.mkdir(exist_ok=True)

# ──────────────────────────────────────────────────────────────────────────
#  REPORT DEFINITIONS
# ──────────────────────────────────────────────────────────────────────────
REPORTS = [
    # ── DIABETES ────────────────────────────────────────────────────────
    {
        'disease': 'Diabetes',
        'patient': 'Darshana Soni',
        'age': 44, 'gender': 'Female',
        'risk': 'Low Risk',
        'params': [
            ('Fasting Blood Glucose', '92', 'mg/dL', '70–100',   'N'),
            ('HbA1c',                 '5.4', '%',     '< 5.7',    'N'),
            ('Postprandial Glucose',  '118', 'mg/dL', '< 140',    'N'),
            ('Insulin (Fasting)',       '8', 'µIU/mL','2–25',     'N'),
            ('HOMA-IR',               '1.8', '',      '< 2.5',    'N'),
            ('Urine Glucose',       'Absent', '',     'Absent',   'N'),
        ],
        'interpretation': (
            'All glycaemic parameters are within normal range. '
            'No evidence of diabetes or prediabetes. Maintain healthy lifestyle.'
        ),
        'key_abnormals': 'None',
    },
    {
        'disease': 'Diabetes',
        'patient': 'Darshana Soni',
        'age': 45, 'gender': 'Female',
        'risk': 'Medium Risk',
        'params': [
            ('Fasting Blood Glucose', '112', 'mg/dL', '70–100',   'H'),
            ('HbA1c',                 '6.1', '%',     '< 5.7',    'H'),
            ('Postprandial Glucose',  '158', 'mg/dL', '< 140',    'H'),
            ('Insulin (Fasting)',      '14', 'µIU/mL','2–25',     'N'),
            ('HOMA-IR',               '3.9', '',      '< 2.5',    'H'),
            ('Urine Glucose',       'Absent', '',     'Absent',   'N'),
        ],
        'interpretation': (
            'Fasting glucose and HbA1c indicate prediabetes. Insulin resistance present (elevated HOMA-IR). '
            'Lifestyle modification and follow-up in 3 months strongly advised.'
        ),
        'key_abnormals': 'FBS ↑, HbA1c ↑, HOMA-IR ↑',
    },
    {
        'disease': 'Diabetes',
        'patient': 'Darshana Soni',
        'age': 44, 'gender': 'Female',
        'risk': 'High Risk',
        'params': [
            ('Fasting Blood Glucose', '234', 'mg/dL', '70–100',   'H'),
            ('HbA1c',                 '9.2', '%',     '< 5.7',    'H'),
            ('Postprandial Glucose',  '312', 'mg/dL', '< 140',    'H'),
            ('Insulin (Fasting)',       '3', 'µIU/mL','2–25',     'N'),
            ('HOMA-IR',               '1.7', '',      '< 2.5',    'N'),
            ('C-Peptide',             '0.4', 'ng/mL', '0.8–3.1',  'L'),
            ('Urine Glucose',      'Positive', '',    'Absent',   'H'),
            ('Urine Ketones',       'Trace', '',      'Absent',   'H'),
        ],
        'interpretation': (
            'Severely elevated fasting and postprandial glucose with HbA1c of 9.2% indicates uncontrolled Type 2 Diabetes. '
            'Low C-peptide suggests reduced insulin secretion. Urgent diabetologist referral required.'
        ),
        'key_abnormals': 'FBS ↑↑, HbA1c ↑↑, PPG ↑↑, C-Peptide ↓',
    },
    {
        'disease': 'Diabetes',
        'patient': 'Darshana Soni',
        'age': 44, 'gender': 'Female',
        'risk': 'Borderline',
        'params': [
            ('Fasting Blood Glucose', '103', 'mg/dL', '70–100',   'H'),
            ('HbA1c',                 '5.8', '%',     '< 5.7',    'H'),
            ('Postprandial Glucose',  '136', 'mg/dL', '< 140',    'N'),
            ('Insulin (Fasting)',      '11', 'µIU/mL','2–25',     'N'),
            ('HOMA-IR',               '2.8', '',      '< 2.5',    'H'),
            ('Urine Glucose',       'Absent', '',     'Absent',   'N'),
        ],
        'interpretation': (
            'Borderline fasting glucose with mildly elevated HbA1c. Consistent with early impaired fasting glucose. '
            'Dietary counselling and weight management advised. Repeat in 6 months.'
        ),
        'key_abnormals': 'FBS borderline ↑, HbA1c borderline ↑',
    },
    {
        'disease': 'Diabetes',
        'patient': 'Darshana Soni',
        'age': 44, 'gender': 'Female',
        'risk': 'Prediabetic',
        'params': [
            ('Fasting Blood Glucose', '108', 'mg/dL', '70–100',   'H'),
            ('HbA1c',                 '6.0', '%',     '< 5.7',    'H'),
            ('Postprandial Glucose',  '148', 'mg/dL', '< 140',    'H'),
            ('Insulin (Fasting)',      '16', 'µIU/mL','2–25',     'N'),
            ('HOMA-IR',               '4.3', '',      '< 2.5',    'H'),
            ('Urine Glucose',       'Absent', '',     'Absent',   'N'),
        ],
        'interpretation': (
            'Prediabetes confirmed based on ADA criteria (FBS 100–125, HbA1c 5.7–6.4%). '
            'Significant insulin resistance. Lifestyle intervention can prevent progression to T2DM.'
        ),
        'key_abnormals': 'FBS ↑, HbA1c ↑, PPG ↑, HOMA-IR ↑↑',
    },

    # ── HEART DISEASE ───────────────────────────────────────────────────
    {
        'disease': 'Heart Disease',
        'patient': 'Kavya Nair',
        'age': 29, 'gender': 'Female',
        'risk': 'Low Risk',
        'params': [
            ('Total Cholesterol',   '168', 'mg/dL', '< 200',    'N'),
            ('LDL Cholesterol',      '94', 'mg/dL', '< 130',    'N'),
            ('HDL Cholesterol',      '62', 'mg/dL', '> 50 (F)', 'N'),
            ('Triglycerides',        '88', 'mg/dL', '< 150',    'N'),
            ('hsCRP',               '0.4', 'mg/L',  '< 1.0',    'N'),
            ('ECG',              'Normal', '',       'Normal',   'N'),
        ],
        'interpretation': (
            'Cardiovascular risk profile is excellent. All cardiac biomarkers within optimal range. '
            'No intervention required. Annual check-up recommended.'
        ),
        'key_abnormals': 'None',
    },
    {
        'disease': 'Heart Disease',
        'patient': 'Rajesh Gupta',
        'age': 52, 'gender': 'Male',
        'risk': 'Medium Risk',
        'params': [
            ('Total Cholesterol',   '218', 'mg/dL', '< 200',    'H'),
            ('LDL Cholesterol',     '142', 'mg/dL', '< 130',    'H'),
            ('HDL Cholesterol',      '38', 'mg/dL', '> 40 (M)', 'L'),
            ('Triglycerides',       '188', 'mg/dL', '< 150',    'H'),
            ('hsCRP',               '2.4', 'mg/L',  '< 1.0',    'H'),
            ('Troponin I',         '0.01', 'ng/mL', '< 0.04',   'N'),
            ('BNP',                  '48', 'pg/mL', '< 100',    'N'),
        ],
        'interpretation': (
            'Elevated LDL, low HDL, and high triglycerides with elevated hsCRP indicate moderate cardiovascular risk. '
            'Dietary changes, exercise, and possible statin therapy warranted. Cardiology consult advised.'
        ),
        'key_abnormals': 'LDL ↑, HDL ↓, TG ↑, hsCRP ↑',
    },
    {
        'disease': 'Heart Disease',
        'patient': 'Mohan Das',
        'age': 61, 'gender': 'Male',
        'risk': 'High Risk',
        'params': [
            ('Total Cholesterol',   '267', 'mg/dL', '< 200',    'H'),
            ('LDL Cholesterol',     '188', 'mg/dL', '< 130',    'H'),
            ('HDL Cholesterol',      '32', 'mg/dL', '> 40 (M)', 'L'),
            ('Triglycerides',       '278', 'mg/dL', '< 150',    'H'),
            ('hsCRP',               '4.8', 'mg/L',  '< 1.0',    'H'),
            ('Troponin I',         '0.08', 'ng/mL', '< 0.04',   'H'),
            ('BNP',                 '210', 'pg/mL', '< 100',    'H'),
            ('ECG',    'ST depression', '', 'Normal',            'H'),
        ],
        'interpretation': (
            'High-risk cardiovascular profile with elevated Troponin I and BNP. ST changes on ECG. '
            'Urgent cardiology evaluation and possible catheterisation required. Do NOT delay.'
        ),
        'key_abnormals': 'Troponin ↑, BNP ↑, LDL ↑↑, ECG abnormal',
    },
    {
        'disease': 'Heart Disease',
        'patient': 'Sunita Reddy',
        'age': 47, 'gender': 'Female',
        'risk': 'Borderline',
        'params': [
            ('Total Cholesterol',   '204', 'mg/dL', '< 200',    'H'),
            ('LDL Cholesterol',     '128', 'mg/dL', '< 130',    'N'),
            ('HDL Cholesterol',      '52', 'mg/dL', '> 50 (F)', 'N'),
            ('Triglycerides',       '152', 'mg/dL', '< 150',    'H'),
            ('hsCRP',               '1.2', 'mg/L',  '< 1.0',    'H'),
            ('Troponin I',         '0.02', 'ng/mL', '< 0.04',   'N'),
        ],
        'interpretation': (
            'Mildly elevated total cholesterol and triglycerides. hsCRP slightly above optimal. '
            'Borderline risk. Heart-healthy diet and 6-month follow-up recommended.'
        ),
        'key_abnormals': 'TC borderline ↑, TG borderline ↑',
    },
    {
        'disease': 'Heart Disease',
        'patient': 'Arjun Mehta',
        'age': 55, 'gender': 'Male',
        'risk': 'Critical',
        'params': [
            ('Total Cholesterol',   '289', 'mg/dL', '< 200',    'H'),
            ('LDL Cholesterol',     '212', 'mg/dL', '< 130',    'H'),
            ('HDL Cholesterol',      '28', 'mg/dL', '> 40 (M)', 'L'),
            ('Triglycerides',       '356', 'mg/dL', '< 150',    'H'),
            ('hsCRP',               '8.2', 'mg/L',  '< 1.0',    'H'),
            ('Troponin I',         '0.22', 'ng/mL', '< 0.04',   'H'),
            ('BNP',                 '480', 'pg/mL', '< 100',    'H'),
            ('ECG',          'LBBB pattern', '',    'Normal',    'H'),
        ],
        'interpretation': (
            'CRITICAL: Markedly elevated Troponin I (0.22 ng/mL) and BNP (480 pg/mL) with LBBB pattern on ECG. '
            'Acute myocardial events cannot be excluded. IMMEDIATE emergency evaluation required.'
        ),
        'key_abnormals': 'Troponin ↑↑ CRITICAL, BNP ↑↑, LBBB, LDL ↑↑',
    },

    # ── HYPERTENSION ───────────────────────────────────────────────────
    {
        'disease': 'Hypertension',
        'patient': 'Deepa Joshi',
        'age': 32, 'gender': 'Female',
        'risk': 'Low Risk',
        'params': [
            ('Systolic BP',          '118', 'mmHg', '< 120',    'N'),
            ('Diastolic BP',          '76', 'mmHg', '< 80',     'N'),
            ('Heart Rate',            '72', 'bpm',  '60–100',   'N'),
            ('Serum Sodium',         '140', 'mEq/L','135–145',  'N'),
            ('Serum Potassium',      '4.1', 'mEq/L','3.5–5.0',  'N'),
            ('Serum Creatinine',     '0.8', 'mg/dL','0.6–1.2',  'N'),
            ('Urine Albumin',       '< 30', 'mg/g', '< 30',     'N'),
        ],
        'interpretation': (
            'Blood pressure and all renal/electrolyte parameters are normal. '
            'No evidence of hypertension. Lifestyle maintenance advised.'
        ),
        'key_abnormals': 'None',
    },
    {
        'disease': 'Hypertension',
        'patient': 'Amit Trivedi',
        'age': 44, 'gender': 'Male',
        'risk': 'Medium Risk',
        'params': [
            ('Systolic BP',          '148', 'mmHg', '< 120',    'H'),
            ('Diastolic BP',          '94', 'mmHg', '< 80',     'H'),
            ('Heart Rate',            '86', 'bpm',  '60–100',   'N'),
            ('Serum Sodium',         '144', 'mEq/L','135–145',  'N'),
            ('Serum Potassium',      '3.6', 'mEq/L','3.5–5.0',  'N'),
            ('Serum Creatinine',     '1.1', 'mg/dL','0.6–1.2',  'N'),
            ('Urine Albumin',         '38', 'mg/g', '< 30',     'H'),
        ],
        'interpretation': (
            'Stage 1 Hypertension (148/94 mmHg). Microalbuminuria indicates early end-organ effect on kidneys. '
            'Antihypertensive therapy and low-salt diet recommended. Monthly BP monitoring.'
        ),
        'key_abnormals': 'SBP ↑, DBP ↑, Microalbuminuria',
    },
    {
        'disease': 'Hypertension',
        'patient': 'Ramesh Yadav',
        'age': 63, 'gender': 'Male',
        'risk': 'High Risk',
        'params': [
            ('Systolic BP',          '178', 'mmHg', '< 120',    'H'),
            ('Diastolic BP',         '108', 'mmHg', '< 80',     'H'),
            ('Heart Rate',            '96', 'bpm',  '60–100',   'N'),
            ('Serum Sodium',         '148', 'mEq/L','135–145',  'H'),
            ('Serum Potassium',      '3.2', 'mEq/L','3.5–5.0',  'L'),
            ('Serum Creatinine',     '1.6', 'mg/dL','0.6–1.2',  'H'),
            ('eGFR',                  '48', 'mL/min','≥ 60',    'L'),
            ('Urine Albumin',        '185', 'mg/g', '< 30',     'H'),
        ],
        'interpretation': (
            'Severe Stage 2 Hypertension with hypokalemia and early CKD (eGFR 48). '
            'Significant renal involvement. Combination antihypertensive therapy urgent. Nephrology referral.'
        ),
        'key_abnormals': 'SBP ↑↑, DBP ↑↑, Creatinine ↑, eGFR ↓, Macroalbuminuria',
    },
    {
        'disease': 'Hypertension',
        'patient': 'Meena Pillai',
        'age': 39, 'gender': 'Female',
        'risk': 'Borderline',
        'params': [
            ('Systolic BP',          '132', 'mmHg', '< 120',    'H'),
            ('Diastolic BP',          '84', 'mmHg', '< 80',     'H'),
            ('Heart Rate',            '78', 'bpm',  '60–100',   'N'),
            ('Serum Sodium',         '141', 'mEq/L','135–145',  'N'),
            ('Serum Potassium',      '4.0', 'mEq/L','3.5–5.0',  'N'),
            ('Serum Creatinine',     '0.9', 'mg/dL','0.6–1.2',  'N'),
            ('Urine Albumin',       '< 30', 'mg/g', '< 30',     'N'),
        ],
        'interpretation': (
            'Elevated Normal / Borderline Stage 1 Hypertension. No target organ damage currently. '
            'DASH diet, exercise, and stress management recommended. Re-evaluate in 3 months.'
        ),
        'key_abnormals': 'SBP mildly ↑, DBP mildly ↑',
    },
    {
        'disease': 'Hypertension',
        'patient': 'Prakash Iyer',
        'age': 57, 'gender': 'Male',
        'risk': 'Stage 2',
        'params': [
            ('Systolic BP',          '164', 'mmHg', '< 120',    'H'),
            ('Diastolic BP',          '102', 'mmHg','< 80',     'H'),
            ('Heart Rate',            '92', 'bpm',  '60–100',   'N'),
            ('Serum Sodium',         '146', 'mEq/L','135–145',  'H'),
            ('Serum Potassium',      '3.4', 'mEq/L','3.5–5.0',  'L'),
            ('Serum Creatinine',     '1.4', 'mg/dL','0.6–1.2',  'H'),
            ('eGFR',                  '58', 'mL/min','≥ 60',    'L'),
            ('Urine Albumin',         '72', 'mg/g', '< 30',     'H'),
        ],
        'interpretation': (
            'Stage 2 Hypertension (164/102 mmHg). Hypokalemia and borderline renal impairment detected. '
            'Immediate pharmacological treatment required. Cardiology and nephrology co-management.'
        ),
        'key_abnormals': 'SBP ↑↑, DBP ↑↑, K ↓, Creatinine ↑, eGFR borderline',
    },

    # ── CHOLESTEROL ────────────────────────────────────────────────────
    {
        'disease': 'Cholesterol',
        'patient': 'Neha Kapoor',
        'age': 27, 'gender': 'Female',
        'risk': 'Normal',
        'params': [
            ('Total Cholesterol',   '172', 'mg/dL', '< 200',     'N'),
            ('LDL Cholesterol',      '98', 'mg/dL', '< 130',     'N'),
            ('HDL Cholesterol',      '64', 'mg/dL', '> 50 (F)',  'N'),
            ('Triglycerides',        '72', 'mg/dL', '< 150',     'N'),
            ('Non-HDL Cholesterol', '108', 'mg/dL', '< 160',     'N'),
            ('LDL/HDL Ratio',       '1.5', '',       '< 3.5',    'N'),
            ('TC/HDL Ratio',        '2.7', '',       '< 5.0',    'N'),
        ],
        'interpretation': (
            'Optimal lipid profile. All parameters within desirable range. '
            'Continue balanced diet and regular physical activity.'
        ),
        'key_abnormals': 'None',
    },
    {
        'disease': 'Cholesterol',
        'patient': 'Sanjay Bhatt',
        'age': 48, 'gender': 'Male',
        'risk': 'Borderline',
        'params': [
            ('Total Cholesterol',   '207', 'mg/dL', '< 200',     'H'),
            ('LDL Cholesterol',     '128', 'mg/dL', '< 130',     'N'),
            ('HDL Cholesterol',      '44', 'mg/dL', '> 40 (M)',  'N'),
            ('Triglycerides',       '158', 'mg/dL', '< 150',     'H'),
            ('Non-HDL Cholesterol', '163', 'mg/dL', '< 160',     'H'),
            ('LDL/HDL Ratio',       '2.9', '',       '< 3.5',    'N'),
            ('TC/HDL Ratio',        '4.7', '',       '< 5.0',    'N'),
        ],
        'interpretation': (
            'Borderline elevated total cholesterol and triglycerides. Non-HDL cholesterol slightly above target. '
            'Dietary modification recommended. Avoid saturated fats and refined carbohydrates.'
        ),
        'key_abnormals': 'TC borderline ↑, TG borderline ↑',
    },
    {
        'disease': 'Cholesterol',
        'patient': 'Harish Chandra',
        'age': 54, 'gender': 'Male',
        'risk': 'High',
        'params': [
            ('Total Cholesterol',   '248', 'mg/dL', '< 200',     'H'),
            ('LDL Cholesterol',     '172', 'mg/dL', '< 130',     'H'),
            ('HDL Cholesterol',      '36', 'mg/dL', '> 40 (M)',  'L'),
            ('Triglycerides',       '224', 'mg/dL', '< 150',     'H'),
            ('Non-HDL Cholesterol', '212', 'mg/dL', '< 160',     'H'),
            ('LDL/HDL Ratio',       '4.8', '',       '< 3.5',    'H'),
            ('TC/HDL Ratio',        '6.9', '',       '< 5.0',    'H'),
        ],
        'interpretation': (
            'High-risk dyslipidaemia. Elevated LDL, depressed HDL, and high triglycerides with unfavourable ratios. '
            'Statin therapy indicated. Dietitian referral and lifestyle overhaul required.'
        ),
        'key_abnormals': 'LDL ↑↑, HDL ↓, TG ↑↑, Ratios ↑↑',
    },
    {
        'disease': 'Cholesterol',
        'patient': 'Dinesh Shah',
        'age': 60, 'gender': 'Male',
        'risk': 'Very High',
        'params': [
            ('Total Cholesterol',   '312', 'mg/dL', '< 200',     'H'),
            ('LDL Cholesterol',     '228', 'mg/dL', '< 130',     'H'),
            ('HDL Cholesterol',      '28', 'mg/dL', '> 40 (M)',  'L'),
            ('Triglycerides',       '448', 'mg/dL', '< 150',     'H'),
            ('Non-HDL Cholesterol', '284', 'mg/dL', '< 160',     'H'),
            ('LDL/HDL Ratio',       '8.1', '',       '< 3.5',    'H'),
            ('TC/HDL Ratio',       '11.1', '',       '< 5.0',    'H'),
            ('Lp(a)',                '68', 'mg/dL',  '< 30',     'H'),
        ],
        'interpretation': (
            'VERY HIGH RISK: Severe hypercholesterolaemia with extremely high triglycerides (448 mg/dL) — '
            'pancreatitis risk. Elevated Lp(a) indicates additional genetic risk. '
            'Urgent high-intensity statin + fibrate combination. Hospitalisation may be needed.'
        ),
        'key_abnormals': 'LDL ↑↑↑, TG ↑↑↑ (pancreatitis risk), Lp(a) ↑',
    },
    {
        'disease': 'Cholesterol',
        'patient': 'Lalita Desai',
        'age': 51, 'gender': 'Female',
        'risk': 'Mixed Dyslipidaemia',
        'params': [
            ('Total Cholesterol',   '242', 'mg/dL', '< 200',     'H'),
            ('LDL Cholesterol',     '158', 'mg/dL', '< 130',     'H'),
            ('HDL Cholesterol',      '32', 'mg/dL', '> 50 (F)',  'L'),
            ('Triglycerides',       '318', 'mg/dL', '< 150',     'H'),
            ('VLDL Cholesterol',     '58', 'mg/dL', '< 30',      'H'),
            ('Non-HDL Cholesterol', '210', 'mg/dL', '< 160',     'H'),
            ('LDL/HDL Ratio',       '4.9', '',       '< 3.5',    'H'),
            ('TC/HDL Ratio',        '7.6', '',       '< 5.0',    'H'),
            ('Lp(a)',                '42', 'mg/dL',  '< 30',     'H'),
        ],
        'interpretation': (
            'Mixed dyslipidaemia: elevated LDL and VLDL with very low HDL and high triglycerides in a post-menopausal pattern. '
            'Elevated Lp(a) amplifies risk. Combination lipid-lowering therapy and endocrine evaluation recommended.'
        ),
        'key_abnormals': 'LDL ↑, HDL ↓↓, TG ↑↑, VLDL ↑, Lp(a) ↑',
    },
]

# ──────────────────────────────────────────────────────────────────────────
#  PDF BUILDER
# ──────────────────────────────────────────────────────────────────────────
def build_pdf(report: dict, filepath: Path) -> None:
    doc = SimpleDocTemplate(
        str(filepath),
        pagesize=A4,
        leftMargin=18 * mm, rightMargin=18 * mm,
        topMargin=12 * mm,  bottomMargin=18 * mm,
    )

    styles = getSampleStyleSheet()
    W = A4[0] - 36 * mm          # usable width

    def style(name, **kw):
        s = ParagraphStyle(name)
        for k, v in kw.items():
            setattr(s, k, v)
        return s

    h1 = style('h1', fontSize=20, textColor=colors.white, fontName='Helvetica-Bold', alignment=TA_CENTER, leading=24)
    h2 = style('h2', fontSize=10, textColor=colors.HexColor('#bfdbfe'), fontName='Helvetica', alignment=TA_CENTER, leading=13)
    lbl = style('lbl', fontSize=8, textColor=GREY_TEXT, fontName='Helvetica', leading=11)
    val = style('val', fontSize=9, textColor=colors.black, fontName='Helvetica-Bold', leading=12)
    sec = style('sec', fontSize=10, textColor=BLUE_DARK, fontName='Helvetica-Bold', leading=13)
    interp_style = style('interp', fontSize=9, textColor=colors.HexColor('#713f12'), fontName='Helvetica', leading=13, spaceAfter=4)
    footer_style = style('footer', fontSize=7.5, textColor=GREY_TEXT, fontName='Helvetica', alignment=TA_CENTER, leading=10)

    elements = []

    # ── HEADER BANNER ─────────────────────────────────────────────────
    logo_text = Paragraph('LifeCare Diagnostics', h1)
    sub_text  = Paragraph('Advanced Medical Laboratory | ISO 15189 : 2022 Certified | NABL Accredited', h2)
    addr_text = Paragraph('Plot 42, MedCity Complex, Sector 18, Pune 411 001 | Tel: +91-20-2688-4400 | lab@lifecare.in', h2)

    header_table = Table(
        [[logo_text], [sub_text], [addr_text]],
        colWidths=[W],
    )
    header_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), BLUE_DARK),
        ('TOPPADDING',    (0, 0), (-1, 0), 10),
        ('BOTTOMPADDING', (0, -1), (-1, -1), 10),
        ('LEFTPADDING',   (0, 0), (-1, -1), 12),
        ('RIGHTPADDING',  (0, 0), (-1, -1), 12),
        ('ROWBACKGROUNDS', (0, 0), (-1, -1), [BLUE_DARK]),
    ]))
    elements.append(header_table)
    elements.append(Spacer(1, 5 * mm))

    # ── REPORT METADATA BAR ────────────────────────────────────────────
    today = datetime.today()
    collected = today - timedelta(hours=random.randint(4, 18))
    report_id = f'LC{today.strftime("%Y%m")}{random.randint(1000, 9999)}'

    meta = [
        [Paragraph('REPORT ID', lbl),      Paragraph(report_id,                        val),
         Paragraph('COLLECTED ON', lbl),   Paragraph(collected.strftime('%d %b %Y  %H:%M'), val)],
        [Paragraph('REPORTED ON', lbl),    Paragraph(today.strftime('%d %b %Y  %H:%M'), val),
         Paragraph('VALIDATED BY', lbl),   Paragraph('Dr. S. Kulkarni, MD (Pathology)', val)],
    ]
    meta_tbl = Table(meta, colWidths=[W * 0.18, W * 0.32, W * 0.18, W * 0.32])
    meta_tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), GREY_ROW),
        ('BOX',        (0, 0), (-1, -1), 0.4, colors.HexColor('#cbd5e1')),
        ('INNERGRID',  (0, 0), (-1, -1), 0.2, colors.HexColor('#e2e8f0')),
        ('TOPPADDING',    (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING',   (0, 0), (-1, -1), 6),
    ]))
    elements.append(meta_tbl)
    elements.append(Spacer(1, 4 * mm))

    # ── PATIENT INFO BOX (2-column) ────────────────────────────────────
    dob_year = today.year - report['age']
    info_data = [
        [Paragraph('PATIENT NAME', lbl), Paragraph(report['patient'],          val),
         Paragraph('AGE / GENDER',  lbl), Paragraph(f"{report['age']} yrs / {report['gender']}", val)],
        [Paragraph('DATE OF BIRTH', lbl), Paragraph(f"01 Jan {dob_year}",       val),
         Paragraph('REFERRAL BY',   lbl), Paragraph('Self / General Physician', val)],
        [Paragraph('SAMPLE TYPE',   lbl), Paragraph('Venous Blood',              val),
         Paragraph('RISK LEVEL',    lbl), Paragraph(report['risk'],              val)],
    ]
    info_tbl = Table(info_data, colWidths=[W * 0.18, W * 0.32, W * 0.18, W * 0.32])
    info_tbl.setStyle(TableStyle([
        ('BOX',        (0, 0), (-1, -1), 0.5, BLUE_MID),
        ('INNERGRID',  (0, 0), (-1, -1), 0.2, colors.HexColor('#93c5fd')),
        ('BACKGROUND', (0, 0), (-1, -1), BLUE_LIGHT),
        ('TOPPADDING',    (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('LEFTPADDING',   (0, 0), (-1, -1), 6),
    ]))
    elements.append(info_tbl)
    elements.append(Spacer(1, 5 * mm))

    # ── SECTION TITLE ─────────────────────────────────────────────────
    elements.append(Paragraph(f'{report["disease"]} — Laboratory Findings', sec))
    elements.append(Spacer(1, 2 * mm))

    # ── PARAMETER TABLE ────────────────────────────────────────────────
    flag_colors = {'H': RED_FLAG, 'L': colors.HexColor('#d97706'), 'N': GREEN_FLAG}

    col_hdrs = ['Parameter', 'Result', 'Unit', 'Reference Range', 'Flag']
    tbl_data = [col_hdrs]
    for row in report['params']:
        param, result, unit, ref, flag = row
        flag_para = Paragraph(
            f'<font color="{flag_colors.get(flag, GREEN_FLAG).hexval() if hasattr(flag_colors.get(flag, GREEN_FLAG), "hexval") else "black"}">'
            f'<b>{flag}</b></font>',
            style('fp', fontSize=9, fontName='Helvetica-Bold', alignment=TA_CENTER, leading=11)
        )
        # build coloured flag cell
        flag_cell = flag
        tbl_data.append([param, result, unit, ref, flag_cell])

    col_w = [W * 0.33, W * 0.14, W * 0.13, W * 0.28, W * 0.12]
    param_tbl = Table(tbl_data, colWidths=col_w, repeatRows=1)

    ts = TableStyle([
        # Header row
        ('BACKGROUND',   (0, 0), (-1, 0), BLUE_DARK),
        ('TEXTCOLOR',    (0, 0), (-1, 0), colors.white),
        ('FONTNAME',     (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE',     (0, 0), (-1, 0), 9),
        ('ALIGN',        (0, 0), (-1, 0), 'CENTER'),
        ('BOTTOMPADDING',(0, 0), (-1, 0), 6),
        ('TOPPADDING',   (0, 0), (-1, 0), 6),
        # Data rows
        ('FONTNAME',     (0, 1), (-1, -1), 'Helvetica'),
        ('FONTSIZE',     (0, 1), (-1, -1), 8.5),
        ('ROWBACKGROUNDS',(0, 1), (-1, -1), [colors.white, GREY_ROW]),
        ('ALIGN',        (1, 1), (-1, -1), 'CENTER'),
        ('ALIGN',        (0, 1), (0, -1), 'LEFT'),
        ('TOPPADDING',   (0, 1), (-1, -1), 4),
        ('BOTTOMPADDING',(0, 1), (-1, -1), 4),
        ('LEFTPADDING',  (0, 0), (-1, -1), 6),
        # Grid
        ('BOX',          (0, 0), (-1, -1), 0.5, colors.HexColor('#94a3b8')),
        ('INNERGRID',    (0, 0), (-1, -1), 0.2, colors.HexColor('#e2e8f0')),
    ])

    # Colour the Flag column per row
    for i, row in enumerate(report['params'], start=1):
        flag = row[4]
        c = flag_colors.get(flag, GREEN_FLAG)
        ts.add('TEXTCOLOR', (4, i), (4, i), c)
        ts.add('FONTNAME',  (4, i), (4, i), 'Helvetica-Bold')

    param_tbl.setStyle(ts)
    elements.append(param_tbl)
    elements.append(Spacer(1, 5 * mm))

    # ── INTERPRETATION BOX (yellow) ────────────────────────────────────
    interpret_header = Paragraph('Clinical Interpretation', style(
        'ih', fontSize=9, fontName='Helvetica-Bold',
        textColor=colors.HexColor('#713f12'), leading=12))
    interpret_body   = Paragraph(report['interpretation'], interp_style)

    interp_tbl = Table(
        [[interpret_header], [interpret_body]],
        colWidths=[W],
    )
    interp_tbl.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), YELLOW_BG),
        ('BOX',        (0, 0), (-1, -1), 0.8, YELLOW_BDR),
        ('LEFTPADDING',   (0, 0), (-1, -1), 8),
        ('RIGHTPADDING',  (0, 0), (-1, -1), 8),
        ('TOPPADDING',    (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(interp_tbl)
    elements.append(Spacer(1, 6 * mm))

    # ── SIGNATURE SECTION ─────────────────────────────────────────────
    sig_lbl = style('sl', fontSize=8.5, fontName='Helvetica', textColor=GREY_TEXT, alignment=TA_CENTER, leading=11)
    sig_val = style('sv', fontSize=9,   fontName='Helvetica-Bold', textColor=BLUE_DARK, alignment=TA_CENTER, leading=12)

    sig_data = [[
        Paragraph('_________________________\nDr. S. Kulkarni, MD\nLabor. Director', sig_lbl),
        Paragraph('_________________________\nDr. R. Iyer, MBBS\nReviewing Physician', sig_lbl),
        Paragraph('_________________________\nLab Technician\nCertified BMLT', sig_lbl),
    ]]
    sig_tbl = Table(sig_data, colWidths=[W / 3] * 3)
    sig_tbl.setStyle(TableStyle([
        ('ALIGN',   (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN',  (0, 0), (-1, -1), 'TOP'),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
    ]))
    elements.append(sig_tbl)
    elements.append(Spacer(1, 4 * mm))
    elements.append(HRFlowable(width=W, thickness=0.4, color=colors.HexColor('#cbd5e1')))
    elements.append(Spacer(1, 2 * mm))

    # ── FOOTER ────────────────────────────────────────────────────────
    footer_lines = [
        'This report is generated by an accredited diagnostic laboratory and is intended for medical professional use only.',
        'Results should be interpreted in conjunction with clinical findings. For queries call +91-20-2688-4400.',
        f'© {today.year} LifeCare Diagnostics Pvt. Ltd. | Report ID: {report_id} | Page 1 of 1',
    ]
    for line in footer_lines:
        elements.append(Paragraph(line, footer_style))

    doc.build(elements)


# ──────────────────────────────────────────────────────────────────────────
#  ENTRY POINT
# ──────────────────────────────────────────────────────────────────────────
def main():
    print('\n' + '=' * 72)
    print('  EarlyCare — Sample Medical Report Generator')
    print('=' * 72)

    summary_rows = []
    for i, report in enumerate(REPORTS, start=1):
        disease_slug = report['disease'].lower().replace(' ', '_')
        patient_slug = report['patient'].split()[0].lower()
        risk_slug    = report['risk'].lower().replace(' ', '_').replace('/', '_')
        filename     = f'{i:02d}_{disease_slug}_{patient_slug}_{risk_slug}.pdf'
        filepath     = OUTPUT_DIR / filename

        try:
            build_pdf(report, filepath)
            summary_rows.append((
                '✅', filename,
                report['disease'], report['patient'],
                report['risk'],    report['key_abnormals'],
            ))
        except Exception as exc:
            summary_rows.append(('❌', filename, report['disease'], report['patient'], report['risk'], str(exc)))

    # ── SUMMARY TABLE ──────────────────────────────────────────────────
    print(f"\n{'#':<4} {'St':<3} {'Filename':<55} {'Disease':<14} {'Patient':<16} {'Risk':<22} {'Key Abnormals'}")
    print('-' * 145)
    for idx, (st, fn, dis, pat, risk, abnormals) in enumerate(summary_rows, 1):
        print(f"{idx:<4} {st:<3} {fn:<55} {dis:<14} {pat:<16} {risk:<22} {abnormals}")

    generated = sum(1 for r in summary_rows if r[0] == '✅')
    print('\n' + '=' * 72)
    print(f'  {generated}/{len(REPORTS)} PDFs generated → {OUTPUT_DIR}')
    print('=' * 72 + '\n')


if __name__ == '__main__':
    main()
