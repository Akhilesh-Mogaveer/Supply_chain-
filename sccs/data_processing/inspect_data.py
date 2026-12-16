import pandas as pd

from sccs.utils.paths import resolve_raw_data_paths


def main() -> None:
    _, raw_relations_path = resolve_raw_data_paths()
    relations = pd.read_csv(raw_relations_path)

    print("\nFIRST 5 RECORDS")
    print(relations.head())
    print("\nDATASET SHAPE")
    print(relations.shape)
    print("\nCOLUMN NAMES")
    print(relations.columns)
    print("\nDATASET INFORMATION")
    relations.info()
    print("\nMISSING VALUES")
    print(relations.isnull().sum())
    print("\nDUPLICATE RECORDS")
    print(relations.duplicated().sum())


if __name__ == "__main__":
    main()