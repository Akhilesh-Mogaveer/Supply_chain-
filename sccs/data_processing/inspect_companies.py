
import pandas as pd

from sccs.utils.paths import resolve_raw_data_paths


def main() -> None:
    raw_companies_path, _ = resolve_raw_data_paths()
    companies = pd.read_csv(raw_companies_path)

    print("\nFIRST 5 COMPANIES")
    print(companies.head())
    print("\nDATASET SHAPE")
    print(companies.shape)
    print("\nCOLUMN NAMES")
    print(companies.columns)
    print("\nDATASET INFORMATION")
    companies.info()
    print("\nMISSING VALUES")
    print(companies.isnull().sum())
    print("\nDUPLICATE RECORDS")
    print(companies.duplicated().sum())


if __name__ == "__main__":
    main()
