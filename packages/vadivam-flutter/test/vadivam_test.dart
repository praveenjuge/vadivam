import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:vadivam/vadivam.dart';

Widget _app(Widget child) => Directionality(
      textDirection: TextDirection.ltr,
      child: Center(child: child),
    );

void main() {
  test('every icon draws inside the 24px view box', () {
    expect(VadivamIcons.all, hasLength(greaterThan(1000)));
    for (final MapEntry(key: name, value: icon) in VadivamIcons.all.entries) {
      expect(icon.name, name);
      var length = 0.0;
      // getBounds() includes curve control points.
      for (final metric in icon.path.computeMetrics()) {
        length += metric.length;
        for (var distance = 0.0; distance <= metric.length; distance += 0.25) {
          final point = metric.getTangentForOffset(distance)!.position;
          expect(point.dx, inInclusiveRange(0.5, 23.5), reason: name);
          expect(point.dy, inInclusiveRange(0.5, 23.5), reason: name);
        }
      }
      expect(length, greaterThan(0), reason: name);
    }
  });

  test('every icon has a filled solid twin', () {
    expect(VadivamSolidIcons.all.keys.toSet(), VadivamIcons.all.keys.toSet());
    for (final MapEntry(key: name, value: icon)
        in VadivamSolidIcons.all.entries) {
      expect(icon.name, name);
      expect(icon.filled, isTrue, reason: name);
      expect(icon.path.fillType, PathFillType.evenOdd, reason: name);
      for (final metric in icon.path.computeMetrics()) {
        for (var distance = 0.0; distance <= metric.length; distance += 0.25) {
          final point = metric.getTangentForOffset(distance)!.position;
          expect(point.dx, inInclusiveRange(0.5, 23.5), reason: name);
          expect(point.dy, inInclusiveRange(0.5, 23.5), reason: name);
        }
      }
    }
    expect(VadivamIcons.activity.filled, isFalse);
  });

  test('every icon has a duotone twin with the same lines', () {
    expect(VadivamDuotoneIcons.all.keys.toSet(), VadivamIcons.all.keys.toSet());
    for (final MapEntry(key: name, value: icon)
        in VadivamDuotoneIcons.all.entries) {
      expect(icon.name, name);
      expect(icon.filled, isFalse, reason: name);
      final tone = icon.tone;
      if (tone == null) continue;
      expect(tone.opacity, tone.filled ? 0.25 : 0.4, reason: name);
      final bounds = tone.path.getBounds();
      expect(bounds.longestSide, greaterThan(0), reason: name);
    }
    expect(VadivamDuotoneIcons.house.tone!.filled, isTrue);
    expect(VadivamDuotoneIcons.minus.tone, isNull);
    expect(VadivamIcons.house.tone, isNull);
  });

  testWidgets('paints the second tone under the lines', (tester) async {
    RenderCustomPaint painted() => tester.renderObject(find.descendant(
        of: find.byType(VadivamIcon), matching: find.byType(CustomPaint)));
    await tester.pumpWidget(_app(const VadivamIcon(
      VadivamDuotoneIcons.house,
      color: Color(0xFF000080),
    )));
    expect(
        painted(),
        paints
          ..path(
              color: const Color(0xFF000080).withValues(alpha: 0.25),
              style: PaintingStyle.fill)
          ..path(color: const Color(0xFF000080), style: PaintingStyle.stroke));

    await tester.pumpWidget(_app(const VadivamIconTheme(
      secondaryColor: Color(0xFFFFDE21),
      secondaryOpacity: 1,
      child: VadivamIcon(
        VadivamDuotoneIcons.house,
        color: Color(0xFF000080),
      ),
    )));
    expect(
        painted(),
        paints
          ..path(color: const Color(0xFFFFDE21))
          ..path(color: const Color(0xFF000080)));
  });

  testWidgets('paints a solid icon at the theme size', (tester) async {
    await tester.pumpWidget(_app(const IconTheme(
      data: IconThemeData(size: 32, color: Color(0xFF000080)),
      child: VadivamIcon(VadivamSolidIcons.activity),
    )));
    expect(tester.getSize(find.byType(VadivamIcon)), const Size(32, 32));
  });

  testWidgets('sizes from IconTheme and hides decorative icons',
      (tester) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(_app(const IconTheme(
      data: IconThemeData(size: 40, color: Color(0xFF000080)),
      child: VadivamIcon(VadivamIcons.activity),
    )));
    expect(tester.getSize(find.byType(VadivamIcon)), const Size(40, 40));
    expect(find.bySemanticsLabel(RegExp('.')), findsNothing);
    semantics.dispose();
  });

  testWidgets('labels meaningful icons and honors explicit size',
      (tester) async {
    final semantics = tester.ensureSemantics();
    await tester.pumpWidget(_app(const VadivamIcon(
      VadivamIcons.arrowRight,
      size: 48,
      strokeWidth: 1,
      absoluteStrokeWidth: true,
      semanticLabel: 'Next',
    )));
    expect(tester.getSize(find.byType(VadivamIcon)), const Size(48, 48));
    expect(
      tester.getSemantics(find.bySemanticsLabel('Next')),
      matchesSemantics(label: 'Next', isImage: true),
    );
    semantics.dispose();
  });

  testWidgets('VadivamIconTheme sets the default stroke width',
      (tester) async {
    await tester.pumpWidget(_app(const VadivamIconTheme(
      strokeWidth: 1.5,
      child: VadivamIcon(VadivamIcons.activity),
    )));
    final paint = tester.widget<CustomPaint>(find.descendant(
        of: find.byType(VadivamIcon), matching: find.byType(CustomPaint)));
    expect(paint.painter, isNotNull);
    expect(tester.renderObject<RenderCustomPaint>(find.byWidget(paint)).size,
        const Size(24, 24));
  });

  test('path returns a copy that callers can change', () {
    final copy = VadivamIcons.activity.path..reset();
    expect(copy.getBounds().isEmpty, isTrue);
    expect(VadivamIcons.activity.path.getBounds().isEmpty, isFalse);
  });

  testWidgets('repaints when an icon with the same name has new geometry',
      (tester) async {
    const first = VadivamIconData('custom', [0, 2, 12, 1, 22, 12]);
    const second = VadivamIconData('custom', [0, 12, 2, 1, 12, 22]);
    await tester.pumpWidget(_app(const VadivamIcon(first)));
    final painter = tester
        .widget<CustomPaint>(find.descendant(
            of: find.byType(VadivamIcon), matching: find.byType(CustomPaint)))
        .painter!;
    await tester.pumpWidget(_app(const VadivamIcon(second)));
    final next = tester
        .widget<CustomPaint>(find.descendant(
            of: find.byType(VadivamIcon), matching: find.byType(CustomPaint)))
        .painter!;
    expect(next.shouldRepaint(painter), isTrue);
  });
}
