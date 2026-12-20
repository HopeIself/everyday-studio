"""Small independent exercise. All inputs and output are integer cents."""


def quote(unit_cents, quantity):
    if type(unit_cents) is not int or type(quantity) is not int:
        raise TypeError("integer inputs required")
    if unit_cents < 0 or quantity < 1:
        raise ValueError("invalid price or quantity")
    return unit_cents * quantity


if __name__ == "__main__":
    total = quote(365, 2)
    print(f"{total // 100}.{total % 100:02d}")
