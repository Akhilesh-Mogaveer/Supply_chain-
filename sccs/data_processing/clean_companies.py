
import pandas as pd

from sccs.utils.paths import get_processed_data_dir, resolve_raw_data_paths


def main() -> None:
    raw_companies_path, _ = resolve_raw_data_paths()
    companies = pd.read_csv(raw_companies_path)

    clean_companies = companies[["id", "name", "country", "sector", "segment"]].copy()
    for column in clean_companies.columns:
        clean_companies[column] = clean_companies[column].str.strip()

    clean_companies = clean_companies.dropna(subset=["id", "name"])
    clean_companies = clean_companies.drop_duplicates(subset=["id"])

    out_dir = get_processed_data_dir()
    out_dir.mkdir(parents=True, exist_ok=True)
    clean_companies.to_csv(out_dir / "clean_companies.csv", index=False)

    print("\nCLEAN COMPANY DATA")
    print(clean_companies.head())
    print("\nFINAL DATASET SHAPE")
    print(clean_companies.shape)
    print("\nMISSING VALUES")
    print(clean_companies.isnull().sum())
    print("\nDUPLICATE COMPANY IDs")
    print(clean_companies["id"].duplicated().sum())
    print("\nCLEAN COMPANY DATA SAVED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
