<template>
  <!-- What a host's dashboard layout would be: its own header around the Pages screens. -->
  <q-layout view="hHh lpR fFf">
    <q-header class="bg-white text-dark" bordered>
      <q-toolbar>
        <q-icon name="auto_awesome_mosaic" color="primary" size="28px" class="q-mr-sm" />
        <q-toolbar-title class="text-weight-bold">ToloLink Pages</q-toolbar-title>
      </q-toolbar>
    </q-header>
    <q-page-container>
      <q-page><router-view /></q-page>
    </q-page-container>
  </q-layout>
</template>
