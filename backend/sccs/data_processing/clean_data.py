
import pandas as pd

from sccs.utils.paths import get_processed_data_dir, resolve_raw_data_paths


def main() -> None:
    _, raw_relations_path = resolve_raw_data_paths()
    relations = pd.read_csv(raw_relations_path)

    clean_relations = relations[
        ["supplier_id", "supplier_name", "customer_id", "customer_name"]
    ].copy()
    for column in clean_relations.columns:
        clean_relations[column] = clean_relations[column].str.strip()

    clean_relations = clean_relations.dropna(
        subset=["supplier_id", "supplier_name", "customer_id", "customer_name"]
    )
    clean_relations = clean_relations.drop_duplicates(subset=["supplier_id", "customer_id"])

    out_dir = get_processed_data_dir()
    out_dir.mkdir(parents=True, exist_ok=True)
    clean_relations.to_csv(out_dir / "clean_relations.csv", index=False)

    print("\nCLEAN RELATIONSHIP DATA")
    print(clean_relations.head())
    print("\nFINAL DATASET SHAPE")
    print(clean_relations.shape)
    print("\nMISSING VALUES")
    print(clean_relations.isnull().sum())
    print("\nDUPLICATE RELATIONSHIPS")
    print(clean_relations.duplicated(subset=["supplier_id", "customer_id"]).sum())
    print("\nCLEAN DATASET SAVED SUCCESSFULLY!")


if __name__ == "__main__":
    main()
