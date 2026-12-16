
import pandas as pd

from sccs.utils.paths import resolve_raw_data_paths


def main() -> None:
    _, raw_relations_path = resolve_raw_data_paths()
    relations = pd.read_csv(raw_relations_path)

    print("\nUNIQUE SUPPLIERS")
    print(relations["supplier_id"].nunique())
    print("\nUNIQUE CUSTOMERS")
    print(relations["customer_id"].nunique())

    all_companies = set(relations["supplier_id"]) | set(relations["customer_id"])
    print("\nTOTAL UNIQUE COMPANIES")
    print(len(all_companies))
    print("\nSELF-RELATIONSHIPS")
    print((relations["supplier_id"] == relations["customer_id"]).sum())
    print("\nREPEATED SUPPLIER-CUSTOMER PAIRS")
    print(relations.duplicated(subset=["supplier_id", "customer_id"]).sum())


if __name__ == "__main__":
    main()
