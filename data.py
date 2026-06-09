import pandas as pd
import random
from datetime import datetime, timedelta

NUM_RECORDS = 10000

random.seed(42)

groups = {
    "Robotics": [
        "Robot Arm Over-torque Fault",
        "Robot Joint Position Error",
        "Servo Drive Failure",
        "Robot Collision Detection"
    ],
    "Transport": [
        "Conveyor Belt Jam Detected",
        "AGV Obstruction Timeout Fault",
        "Feed Hopper Material Empty",
        "Transfer Mechanism Stalled"
    ],
    "Fluid Sys": [
        "Coolant Pressure Low",
        "Hydraulic Leak Zone 3 Detected",
        "Lubrication Oil Level Low",
        "Main Air Compressor Fault"
    ],
    "Mechanical": [
        "Stamp Die Alignment Error",
        "Welding Torch Gas Flow Low",
        "Bearing Vibration High",
        "Spray Gun Nozzle Clogged"
    ],
    "Electrical": [
        "Power Regulator Overvoltage Warning",
        "Heater Thermal Failure",
        "Exhaust Fan Vibration Limits Exceeded",
        "Motor Current Imbalance"
    ],
    "Quality": [
        "Vision System Calibration Error",
        "Proximity Sensor Breakage",
        "Measurement Tolerance Exceeded",
        "Torque Calibration Failure"
    ],
    "Software": [
        "PLC Fieldbus Communication Fault",
        "SCADA Connection Lost",
        "Database Sync Error",
        "Control Logic Exception"
    ],
    "Safety": [
        "Emergency Stop Activated",
        "Safety Door Interlock Open",
        "Safety Curtain Interrupted",
        "Operator Zone Violation"
    ]
}

lines = [
    "Assembly A",
    "Assembly B",
    "Machining",
    "Painting",
    "Stamping",
    "Welding",
    "Inspection",
    "QA Test",
    "Packaging",
    "Logistics",
    "Engine"
]

shift_weights = {
    "Morning": 0.45,
    "Evening": 0.35,
    "Night": 0.20
}

alarm_type_weights = {
    "Info": 0.20,
    "Warning": 0.45,
    "Fault": 0.25,
    "Critical": 0.10
}

records = []

base_date = datetime.now()

for i in range(NUM_RECORDS):

    alarm_group = random.choice(list(groups.keys()))
    description = random.choice(groups[alarm_group])

    mfg_line = random.choice(lines)

    shift = random.choices(
        list(shift_weights.keys()),
        weights=shift_weights.values()
    )[0]

    alarm_type = random.choices(
        list(alarm_type_weights.keys()),
        weights=alarm_type_weights.values()
    )[0]

    station_num = random.randint(1, 99)

    station = f"ST-{station_num:02d}"

    equipment = f"{alarm_group[:3].upper()}-{random.randint(1,999):03d}"

    if alarm_type == "Critical":
        duration = random.randint(1800, 7200)

    elif alarm_type == "Fault":
        duration = random.randint(300, 1800)

    elif alarm_type == "Warning":
        duration = random.randint(60, 600)

    else:
        duration = random.randint(10, 120)

    on_datetime = base_date - timedelta(
        minutes=random.randint(0, 30 * 24 * 60)
    )

    off_datetime = on_datetime + timedelta(
        seconds=duration
    )

    records.append({
        "id": f"ALM-{10000+i}",
        "description": description,
        "onTime": on_datetime.strftime("%H:%M:%S"),
        "offTime": off_datetime.strftime("%H:%M:%S"),
        "duration": duration,
        "group": alarm_group,
        "mfgLine": mfg_line,
        "equipment": equipment,
        "station": station,
        "shift": shift,
        "type": alarm_type
    })

df = pd.DataFrame(records)

df.to_excel(
    "maruti_alarm_dataset_10000.xlsx",
    index=False
)

print("Generated 10,000 alarms.")
print(df.head())