import { mock } from "bun:test";
import React, { forwardRef } from "react";

function primitive(tag) {
  const Component = forwardRef(
    (
      {
        children,
        testID,
        accessible,
        accessibilityLabel,
        accessibilityRole,
        ...props
      },
      ref,
    ) =>
      React.createElement(
        tag,
        {
          ...props,
          "data-rn-test-id": testID,
          "data-rn-accessible": accessible,
          "data-rn-label": accessibilityLabel,
          "data-rn-role": accessibilityRole,
          ref,
        },
        children,
      ),
  );
  Component.displayName = `NativeSvg.${tag}`;
  return Component;
}

mock.module("react-native-svg", () => ({
  Svg: primitive("svg"),
  Circle: primitive("circle"),
  Ellipse: primitive("ellipse"),
  Line: primitive("line"),
  Path: primitive("path"),
  Polygon: primitive("polygon"),
  Polyline: primitive("polyline"),
  Rect: primitive("rect"),
}));
